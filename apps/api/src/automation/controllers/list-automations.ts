import { and, asc, desc, eq, inArray } from "drizzle-orm";
import db from "../../database";
import { automationRunTable, automationTable } from "../../database/schema";
import type { AutomationKind } from "../definition/triggers";

async function listAutomations(projectId: string, kind?: AutomationKind) {
  const projectAutomations = db
    .select({ id: automationTable.id })
    .from(automationTable)
    .where(eq(automationTable.projectId, projectId));

  // Each automation's newest run, in one query (uses the
  // automation_id + created_at index), so rows can flag a failing rule.
  const lastRun = db
    .selectDistinctOn([automationRunTable.automationId], {
      automationId: automationRunTable.automationId,
      status: automationRunTable.status,
      createdAt: automationRunTable.createdAt,
    })
    .from(automationRunTable)
    .where(inArray(automationRunTable.automationId, projectAutomations))
    .orderBy(
      automationRunTable.automationId,
      desc(automationRunTable.createdAt),
    )
    .as("last_run");

  const rows = await db
    .select({
      automation: automationTable,
      lastRunStatus: lastRun.status,
      lastRunAt: lastRun.createdAt,
    })
    .from(automationTable)
    .leftJoin(lastRun, eq(lastRun.automationId, automationTable.id))
    .where(
      and(
        eq(automationTable.projectId, projectId),
        kind ? eq(automationTable.kind, kind) : undefined,
      ),
    )
    .orderBy(asc(automationTable.position), asc(automationTable.createdAt));

  return rows.map((row) => ({
    ...row.automation,
    lastRunStatus: row.lastRunStatus,
    lastRunAt: row.lastRunAt,
  }));
}

export default listAutomations;
