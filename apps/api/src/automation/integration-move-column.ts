import { and, asc, eq, sql } from "drizzle-orm";
import db from "../database";
import { automationTable } from "../database/schema";

type Reader = Pick<typeof db, "select">;

// The column an integration event moves a task to, from the first enabled
// integration rule with a move_to_column action. Forge sync applies it inside
// its own webhook transaction, as workflow_rule did; the event subscriber
// skips integration triggers so the task is not moved twice. The resulting
// task.status_changed still runs the project's other event rules.
export async function findIntegrationMoveColumnId(
  database: Reader,
  projectId: string,
  integrationType: string,
  eventType: string,
  // Columns that still exist; rules pointing at a deleted column are skipped.
  columnIds: ReadonlySet<string>,
): Promise<string | null> {
  const rules = await database
    .select({ actions: automationTable.actions })
    .from(automationTable)
    .where(
      and(
        eq(automationTable.projectId, projectId),
        eq(automationTable.kind, "event"),
        eq(automationTable.enabled, true),
        sql`${automationTable.trigger}->>'event' = 'integration'`,
        sql`${automationTable.trigger}->>'integrationType' = ${integrationType}`,
        sql`${automationTable.trigger}->>'eventType' = ${eventType}`,
      ),
    )
    .orderBy(asc(automationTable.position), asc(automationTable.createdAt));

  for (const rule of rules) {
    const move = rule.actions.find(
      (action) =>
        action.type === "move_to_column" && columnIds.has(action.columnId),
    );
    if (move?.type === "move_to_column") return move.columnId;
  }
  return null;
}
