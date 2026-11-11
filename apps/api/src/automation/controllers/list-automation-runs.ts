import { and, desc, eq, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import {
  automationRunTable,
  automationTable,
  taskTable,
  userTable,
} from "../../database/schema";
import type { AutomationRunStatus } from "../run-status";

async function listAutomationRuns(
  projectId: string,
  {
    automationId,
    status,
    limit,
    before,
  }: {
    automationId?: string;
    status?: AutomationRunStatus;
    limit: number;
    before?: string;
  },
) {
  if (before) {
    const [cursor] = await db
      .select({ id: automationRunTable.id })
      .from(automationRunTable)
      .innerJoin(
        automationTable,
        eq(automationRunTable.automationId, automationTable.id),
      )
      .where(
        and(
          eq(automationRunTable.id, before),
          eq(automationTable.projectId, projectId),
        ),
      )
      .limit(1);
    if (!cursor) {
      throw new HTTPException(400, {
        message: "Unknown run cursor: pass a run id from a previous page.",
      });
    }
  }

  return db
    .select({
      id: automationRunTable.id,
      automationId: automationRunTable.automationId,
      automationName: automationTable.name,
      taskId: automationRunTable.taskId,
      taskNumber: taskTable.number,
      triggeredByUserId: automationRunTable.triggeredByUserId,
      triggeredByName: userTable.name,
      triggerEvent: automationRunTable.triggerEvent,
      status: automationRunTable.status,
      stepResults: automationRunTable.stepResults,
      error: automationRunTable.error,
      taskCount: automationRunTable.taskCount,
      createdAt: automationRunTable.createdAt,
      updatedAt: automationRunTable.updatedAt,
    })
    .from(automationRunTable)
    .innerJoin(
      automationTable,
      eq(automationRunTable.automationId, automationTable.id),
    )
    .leftJoin(taskTable, eq(automationRunTable.taskId, taskTable.id))
    .leftJoin(userTable, eq(automationRunTable.triggeredByUserId, userTable.id))
    .where(
      and(
        // Scoping by the automation's project keeps another project's runs
        // out even when a foreign automationId is passed.
        eq(automationTable.projectId, projectId),
        automationId
          ? eq(automationRunTable.automationId, automationId)
          : undefined,
        status ? eq(automationRunTable.status, status) : undefined,
        // Compound (createdAt, id) cursor read from the row itself, so runs
        // sharing a timestamp are neither skipped nor repeated.
        before
          ? sql`(${automationRunTable.createdAt}, ${automationRunTable.id}) < (SELECT r.created_at, r.id FROM automation_run r WHERE r.id = ${before})`
          : undefined,
      ),
    )
    .orderBy(desc(automationRunTable.createdAt), desc(automationRunTable.id))
    .limit(limit);
}

export default listAutomationRuns;
