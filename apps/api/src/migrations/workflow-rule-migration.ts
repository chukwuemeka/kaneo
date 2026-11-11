import { eq, sql } from "drizzle-orm";
import { workflowRuleName } from "../automation/workflow-rule-name";
import db from "../database";
import {
  automationTable,
  columnTable,
  dataMigrationTable,
  workflowRuleTable,
} from "../database/schema";

const MARKER_PREFIX = "workflow-rule-automation:";

// Converts each workflow_rule row into an event automation once. Markers are
// per row rather than one completion marker because the column migration
// can still add workflow rules on a later start (pending legacy integrations).
// The automation keeps the rule's id so the shim routes accept old ids, and
// a rule the user later deletes as an automation is never recreated. The
// workflow_rule table is left in place for rollback until the shim is removed.
export async function migrateWorkflowRules() {
  await db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtext('workflow-rule-automation-v1'))`,
    );
    const pending = await tx
      .select({
        id: workflowRuleTable.id,
        projectId: workflowRuleTable.projectId,
        integrationType: workflowRuleTable.integrationType,
        eventType: workflowRuleTable.eventType,
        columnId: workflowRuleTable.columnId,
        columnName: columnTable.name,
        createdAt: workflowRuleTable.createdAt,
      })
      .from(workflowRuleTable)
      .leftJoin(columnTable, eq(workflowRuleTable.columnId, columnTable.id))
      .where(
        sql`NOT EXISTS (SELECT 1 FROM ${dataMigrationTable} WHERE ${dataMigrationTable.id} = ${MARKER_PREFIX} || ${workflowRuleTable.id})`,
      )
      .orderBy(workflowRuleTable.createdAt, workflowRuleTable.id);

    for (const rule of pending) {
      const [row] = await tx
        .select({
          next: sql<number>`coalesce(max(${automationTable.position}) + 1, 0)`,
        })
        .from(automationTable)
        .where(eq(automationTable.projectId, rule.projectId));
      await tx
        .insert(automationTable)
        .values({
          id: rule.id,
          projectId: rule.projectId,
          name: workflowRuleName(
            rule.integrationType,
            rule.eventType,
            rule.columnName,
          ),
          kind: "event",
          position: Number(row?.next ?? 0),
          trigger: {
            kind: "event",
            event: "integration",
            integrationType: rule.integrationType,
            eventType: rule.eventType,
          },
          conditions: [],
          actions: [{ type: "move_to_column", columnId: rule.columnId }],
          createdAt: rule.createdAt,
        })
        .onConflictDoNothing();
      await tx
        .insert(dataMigrationTable)
        .values({ id: MARKER_PREFIX + rule.id })
        .onConflictDoNothing();
    }
  });
}
