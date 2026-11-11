import { and, eq, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { publishAutomationChanged } from "../../automation/publish-automation-changed";
import { parseDefinition } from "../../automation/parse-definition";
import { validateReferences } from "../../automation/references/validate-references";
import { workflowRuleName } from "../../automation/workflow-rule-name";
import db from "../../database";
import { automationTable, columnTable } from "../../database/schema";
import {
  findIntegrationRules,
  toWorkflowRuleRow,
} from "./workflow-rule-automations";

async function upsertWorkflowRule({
  projectId,
  integrationType,
  eventType,
  columnId,
  userId,
  workspaceId,
}: {
  projectId: string;
  integrationType: string;
  eventType: string;
  columnId: string;
  userId: string;
  workspaceId: string;
}) {
  const targetColumn = await db.query.columnTable.findFirst({
    where: and(
      eq(columnTable.id, columnId),
      eq(columnTable.projectId, projectId),
    ),
  });

  if (!targetColumn) {
    throw new HTTPException(400, {
      message: "Column does not belong to the provided project",
    });
  }

  const [existing] = (
    await findIntegrationRules(projectId, { integrationType, eventType })
  ).filter((automation) => toWorkflowRuleRow(automation));

  if (existing) {
    // Retarget the move and re-enable: forge sync ignores disabled rules,
    // and the old UI has no toggle.
    const actions = existing.actions.map((action) =>
      action.type === "move_to_column" ? { ...action, columnId } : action,
    );
    // Re-enabling must not revive stale references (e.g. after a project
    // move), so the saved rule is revalidated like an enable via the new API.
    const definition = parseDefinition({
      trigger: existing.trigger,
      conditions: existing.conditions,
      actions,
    });
    await validateReferences(definition, { projectId, workspaceId, userId });
    const [updated] = await db
      .update(automationTable)
      .set({ actions: definition.actions, enabled: true })
      .where(eq(automationTable.id, existing.id))
      .returning();
    const row = updated && toWorkflowRuleRow(updated);
    if (!row) {
      throw new HTTPException(500, {
        message: "Failed to update workflow rule",
      });
    }
    await publishAutomationChanged(projectId);
    return row;
  }

  const [position] = await db
    .select({
      next: sql<number>`coalesce(max(${automationTable.position}) + 1, 0)`,
    })
    .from(automationTable)
    .where(eq(automationTable.projectId, projectId));

  const [created] = await db
    .insert(automationTable)
    .values({
      projectId,
      name: workflowRuleName(integrationType, eventType, targetColumn.name),
      kind: "event",
      position: Number(position?.next ?? 0),
      trigger: {
        kind: "event",
        event: "integration",
        integrationType,
        eventType,
      },
      conditions: [],
      actions: [{ type: "move_to_column", columnId }],
      createdBy: userId,
    })
    .returning();

  const row = created && toWorkflowRuleRow(created);
  if (!row) {
    throw new HTTPException(500, {
      message: "Failed to create workflow rule",
    });
  }
  await publishAutomationChanged(projectId);
  return row;
}

export default upsertWorkflowRule;
