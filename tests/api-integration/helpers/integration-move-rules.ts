import db, { schema } from "../../../apps/api/src/database";

type MoveRule = {
  projectId: string;
  integrationType: string;
  eventType: string;
  columnId: string;
};

// Seeds forge-event rules the way the product stores them: an enabled event
// automation with an integration trigger and a move_to_column action.
export async function seedIntegrationMoveRules(rules: MoveRule | MoveRule[]) {
  const list = Array.isArray(rules) ? rules : [rules];
  if (list.length === 0) return;
  await db.insert(schema.automationTable).values(
    list.map((rule, position) => ({
      projectId: rule.projectId,
      name: `${rule.eventType} (${rule.integrationType})`,
      kind: "event" as const,
      position,
      trigger: {
        kind: "event" as const,
        event: "integration" as const,
        integrationType: rule.integrationType,
        eventType: rule.eventType,
      },
      conditions: [],
      actions: [{ type: "move_to_column" as const, columnId: rule.columnId }],
    })),
  );
}
