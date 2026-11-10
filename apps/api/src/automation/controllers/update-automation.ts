import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { automationTable } from "../../database/schema";
import type { AutomationDefinition } from "../definition";
import { parseDefinition } from "../parse-definition";
import { validateReferences } from "../references/validate-references";
import getAutomation from "./get-automation";

async function updateAutomation(
  id: string,
  workspaceId: string,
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

  let definition: AutomationDefinition | undefined;
  if (trigger || conditions || actions) {
    // The kind follows the trigger, so the merged definition is validated
    // as a whole against the registry rules for that kind.
    definition = parseDefinition({
      trigger: trigger ?? existing.trigger,
      conditions: conditions ?? existing.conditions,
      actions: actions ?? existing.actions,
    });
    await validateReferences(definition, {
      projectId: existing.projectId,
      workspaceId,
    });
  }

  const [updated] = await db
    .update(automationTable)
    .set({
      name,
      enabled,
      ...(definition && {
        kind: definition.trigger.kind,
        trigger: definition.trigger,
        conditions: definition.conditions,
        actions: definition.actions,
      }),
    })
    .where(eq(automationTable.id, id))
    .returning();

  if (!updated) {
    throw new HTTPException(404, { message: "Automation not found" });
  }
  return updated;
}

export default updateAutomation;
