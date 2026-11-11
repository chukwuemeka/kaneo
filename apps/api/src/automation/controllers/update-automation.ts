import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import {
  automationDueFiredTable,
  automationTable,
} from "../../database/schema";
import type { AutomationDefinition } from "../definition";
import { parseDefinition } from "../parse-definition";
import { publishAutomationChanged } from "../publish-automation-changed";
import { validateReferences } from "../references/validate-references";
import getAutomation from "./get-automation";

async function updateAutomation(
  id: string,
  caller: { workspaceId: string; userId: string },
  changes: {
    name?: string;
    enabled?: boolean;
    trigger?: unknown;
    conditions?: unknown;
    actions?: unknown;
  },
) {
  const existing = await getAutomation(id);
  const { name, enabled, trigger, conditions, actions } = changes;
  const definitionChanged = Boolean(trigger || conditions || actions);

  let definition: AutomationDefinition | undefined;
  // Enabling revalidates too: automations are disabled when a project move
  // or column deletion leaves them with stale references.
  if (definitionChanged || enabled === true) {
    // The kind follows the trigger, so the merged definition is validated
    // as a whole against the registry rules for that kind.
    definition = parseDefinition({
      trigger: trigger ?? existing.trigger,
      conditions: conditions ?? existing.conditions,
      actions: actions ?? existing.actions,
    });
    await validateReferences(definition, {
      projectId: existing.projectId,
      ...caller,
      checkIntegrationConnected:
        trigger !== undefined &&
        JSON.stringify(trigger) !== JSON.stringify(existing.trigger),
    });
  }

  const triggerChanged =
    definition !== undefined &&
    trigger !== undefined &&
    JSON.stringify(definition.trigger) !== JSON.stringify(existing.trigger);

  const [updated] = await db.transaction(async (tx) => {
    // A new due offset is a new schedule: forget what the old one fired.
    if (triggerChanged)
      await tx
        .delete(automationDueFiredTable)
        .where(eq(automationDueFiredTable.automationId, id));
    return tx
      .update(automationTable)
      .set({
        name,
        enabled,
        ...(definition &&
          definitionChanged && {
            kind: definition.trigger.kind,
            trigger: definition.trigger,
            conditions: definition.conditions,
            actions: definition.actions,
          }),
      })
      .where(eq(automationTable.id, id))
      .returning();
  });

  if (!updated) {
    throw new HTTPException(404, { message: "Automation not found" });
  }
  await publishAutomationChanged(updated.projectId);
  return updated;
}

export default updateAutomation;
