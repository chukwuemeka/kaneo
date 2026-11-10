import { and, desc, eq, lt } from "drizzle-orm";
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
        before ? lt(automationRunTable.createdAt, new Date(before)) : undefined,
      ),
    )
    .orderBy(desc(automationRunTable.createdAt), desc(automationRunTable.id))
    .limit(limit);
}

export default listAutomationRuns;
