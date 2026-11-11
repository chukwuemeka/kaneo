import { and, asc, eq, sql } from "drizzle-orm";
import db from "../../database";
import { automationTable } from "../../database/schema";

type AutomationRow = typeof automationTable.$inferSelect;

// Workflow rules are integration-event automations whose actions include a
// move_to_column. This shim exposes them in the old shape for one release.
export function integrationRulesWhere(
  projectId: string,
  filter?: { integrationType: string; eventType: string },
) {
  return and(
    eq(automationTable.projectId, projectId),
    eq(automationTable.kind, "event"),
    sql`${automationTable.trigger}->>'event' = 'integration'`,
    filter
      ? sql`${automationTable.trigger}->>'integrationType' = ${filter.integrationType}`
      : undefined,
    filter
      ? sql`${automationTable.trigger}->>'eventType' = ${filter.eventType}`
      : undefined,
  );
}

export async function findIntegrationRules(
  projectId: string,
  filter?: { integrationType: string; eventType: string },
) {
  return db
    .select()
    .from(automationTable)
    .where(integrationRulesWhere(projectId, filter))
    .orderBy(asc(automationTable.position), asc(automationTable.createdAt));
}

export function toWorkflowRuleRow(automation: AutomationRow) {
  const { trigger } = automation;
  const move = automation.actions.find(
    (action) => action.type === "move_to_column",
  );
  if (
    trigger.kind !== "event" ||
    trigger.event !== "integration" ||
    move?.type !== "move_to_column"
  ) {
    return null;
  }
  return {
    id: automation.id,
    projectId: automation.projectId,
    integrationType: trigger.integrationType,
    eventType: trigger.eventType,
    columnId: move.columnId,
    enabled: automation.enabled,
    createdAt: automation.createdAt,
    updatedAt: automation.updatedAt,
  };
}
