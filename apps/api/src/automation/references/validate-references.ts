import { and, eq, inArray, isNull } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { validateWebhookUrl } from "../../admin/webhooks/validate-webhook-url";
import { CHAT_INTEGRATION_TYPES } from "../delivery/channel-escape";
import { findInaccessibleProjectIds } from "../../project-access/find-inaccessible-project-ids";
import db from "../../database";
import {
  columnTable,
  customFieldDefinitionTable,
  integrationTable,
  labelTable,
  projectTable,
  workspaceUserTable,
} from "../../database/schema";
import type { AutomationDefinition } from "../definition";
import { collectReferences } from "./collect-references";

type Scope = {
  projectId: string;
  workspaceId: string;
  // The caller; restricted members may only target projects they can see.
  userId: string;
  // Only when the trigger is new or changed: migrated rules keep working
  // after their repository is disconnected (shown with a badge in the UI).
  checkIntegrationConnected?: boolean;
};

async function assertAllFound(
  label: string,
  wanted: Set<string>,
  load: (ids: string[]) => Promise<{ id: string }[]>,
) {
  if (wanted.size === 0) return;
  const ids = [...wanted];
  const found = new Set((await load(ids)).map((row) => row.id));
  const missing = ids.filter((id) => !found.has(id));
  if (missing.length > 0) {
    // Same message whether the ID is unknown or belongs elsewhere, so the
    // response never confirms that another tenant's ID exists.
    throw new HTTPException(400, {
      message: `Unknown ${label} for this project: ${missing.join(", ")}`,
    });
  }
}

// Rejects any column, label, custom field, member, project or integration
// that does not belong to the automation's project or workspace.
export async function validateReferences(
  definition: AutomationDefinition,
  { projectId, workspaceId, userId, checkIntegrationConnected }: Scope,
) {
  const refs = collectReferences(definition);

  if (
    definition.trigger.kind === "event" &&
    definition.trigger.event === "task.project_changed" &&
    definition.trigger.otherProjectId === projectId
  )
    throw new HTTPException(400, {
      message: "A task can't move between a project and itself.",
    });

  if (refs.projectIds.has(projectId)) {
    // Only move_to_project can reach here for the rule's own project;
    // create_linked_task into the same project stays allowed.
    const selfMove = definition.actions.some(
      (action) =>
        action.type === "move_to_project" &&
        action.targetProjectId === projectId,
    );
    if (selfMove)
      throw new HTTPException(400, {
        message: "Use move_to_column to move a task within this project.",
      });
    if (
      definition.actions.some(
        (action) =>
          action.type === "copy_to_project" && action.projectId === projectId,
      )
    )
      throw new HTTPException(400, {
        message: "Choose a different project to copy to.",
      });
  }

  await assertAllFound("column", refs.columnIds, (ids) =>
    db
      .select({ id: columnTable.id })
      .from(columnTable)
      .where(
        and(inArray(columnTable.id, ids), eq(columnTable.projectId, projectId)),
      ),
  );
  await assertAllFound("label", refs.labelIds, (ids) =>
    db
      .select({ id: labelTable.id })
      .from(labelTable)
      .where(
        and(
          inArray(labelTable.id, ids),
          eq(labelTable.workspaceId, workspaceId),
          isNull(labelTable.taskId),
        ),
      ),
  );
  await assertAllFound("custom field", refs.fieldIds, (ids) =>
    db
      .select({ id: customFieldDefinitionTable.id })
      .from(customFieldDefinitionTable)
      .where(
        and(
          inArray(customFieldDefinitionTable.id, ids),
          eq(customFieldDefinitionTable.projectId, projectId),
        ),
      ),
  );
  if (refs.numberFieldIds.size > 0) {
    const fields = await db
      .select({
        id: customFieldDefinitionTable.id,
        type: customFieldDefinitionTable.type,
      })
      .from(customFieldDefinitionTable)
      .where(
        and(
          inArray(customFieldDefinitionTable.id, [...refs.numberFieldIds]),
          eq(customFieldDefinitionTable.projectId, projectId),
        ),
      );
    if (fields.some((field) => field.type !== "number"))
      throw new HTTPException(400, {
        message: "Sorting by a custom field needs a number field",
      });
  }
  await assertAllFound("member", refs.userIds, (ids) =>
    db
      .select({ id: workspaceUserTable.userId })
      .from(workspaceUserTable)
      .where(
        and(
          inArray(workspaceUserTable.userId, ids),
          eq(workspaceUserTable.workspaceId, workspaceId),
        ),
      ),
  );
  await assertAllFound("project", refs.projectIds, (ids) =>
    db
      .select({ id: projectTable.id })
      .from(projectTable)
      .where(
        and(
          inArray(projectTable.id, ids),
          eq(projectTable.workspaceId, workspaceId),
        ),
      ),
  );
  // project:update is a workspace-wide permission, already checked on this
  // workspace; project visibility is per member, so check it per target.
  const hidden = await findInaccessibleProjectIds(userId, [...refs.projectIds]);
  if (hidden.length > 0) {
    throw new HTTPException(400, {
      message: `Unknown project for this project: ${hidden.join(", ")}`,
    });
  }
  if (refs.targetColumns.size > 0) {
    const ids = [...refs.targetColumns.keys()];
    const rows = await db
      .select({ id: columnTable.id, projectId: columnTable.projectId })
      .from(columnTable)
      .where(inArray(columnTable.id, ids));
    const projectOf = new Map(rows.map((row) => [row.id, row.projectId]));
    const bad = ids.filter(
      (id) => projectOf.get(id) !== refs.targetColumns.get(id),
    );
    if (bad.length > 0)
      throw new HTTPException(400, {
        message: `Unknown column for this project: ${bad.join(", ")}`,
      });
  }
  await assertAllFound("integration", refs.integrationIds, (ids) =>
    db
      .select({ id: integrationTable.id })
      .from(integrationTable)
      .where(
        and(
          inArray(integrationTable.id, ids),
          eq(integrationTable.projectId, projectId),
          // Only chat integrations can take a posted message.
          inArray(integrationTable.type, [...CHAT_INTEGRATION_TYPES]),
        ),
      ),
  );

  // SSRF: a webhook must resolve to a public address. Checked again, with
  // the socket's DNS answers, on every delivery.
  for (const action of definition.actions)
    if (action.type === "call_webhook") await validateWebhookUrl(action.url);

  const { trigger } = definition;
  if (
    checkIntegrationConnected &&
    trigger.kind === "event" &&
    trigger.event === "integration"
  ) {
    const [connected] = await db
      .select({ id: integrationTable.id })
      .from(integrationTable)
      .where(
        and(
          eq(integrationTable.projectId, projectId),
          eq(integrationTable.type, trigger.integrationType),
        ),
      )
      .limit(1);
    if (!connected) {
      throw new HTTPException(400, {
        message: `${trigger.integrationType} is not connected to this project`,
      });
    }
  }
}
