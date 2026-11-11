import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { automationTable } from "../../database/schema";
import type { PermissionMap } from "../../utils/role-permissions";
import { evaluateConditions } from "../evaluate-conditions";
import {
  firstDeniedAction,
  memberPermissionChecker,
  type RunSummary,
  runAutomation,
} from "../run";
import { loadConditionTask } from "../run/load-condition-task";
import { loadProjectTasks } from "../run/run-queries";
import { isBatchable } from "./batchable";
import { boardRunLimiter } from "./board-rate-limit";
import { runBoardBatch } from "./board-batch";
import {
  resolveBoardTasks,
  resolveCardTask,
  type RunTarget,
} from "./resolve-run-tasks";

export type RunButtonInput = {
  automationId: string;
  workspaceId: string;
  userId: string;
  apiKeyPermissions?: PermissionMap | null;
  target: RunTarget;
  now?: Date;
};

/**
 * Runs a card or board button as the clicking member. The route only needs
 * project read; every step is then checked against the member's own
 * permissions, so a viewer cannot reach writes through a button.
 */
export async function runButton(input: RunButtonInput): Promise<RunSummary> {
  const automation = await db.query.automationTable.findFirst({
    where: eq(automationTable.id, input.automationId),
  });
  if (!automation)
    throw new HTTPException(404, { message: "Automation not found" });
  if (automation.kind !== "manual_card" && automation.kind !== "manual_board")
    throw new HTTPException(400, {
      message: "Only card and board buttons can be run",
    });
  if (!automation.enabled)
    throw new HTTPException(400, { message: "This button is turned off" });

  const can = await memberPermissionChecker(
    input.workspaceId,
    input.userId,
    input.apiKeyPermissions,
  );
  const denied = firstDeniedAction(automation.actions, can);
  if (denied !== -1)
    throw new HTTPException(403, {
      message: `You can't run step ${denied + 1} of this button`,
    });

  const actor = {
    kind: "member" as const,
    userId: input.userId,
    apiKeyPermissions: input.apiKeyPermissions,
  };
  if (automation.kind === "manual_card") {
    const taskId = await resolveCardTask(automation.projectId, input.target);
    return runAutomation(automation, {
      task: { id: taskId },
      actor,
      now: input.now,
    });
  }

  const taskIds = await resolveBoardTasks(
    automation.projectId,
    input.workspaceId,
    input.target,
  );
  if (!boardRunLimiter.take(automation.projectId))
    throw new HTTPException(429, {
      message: "Too many board runs in this project; try again in a minute",
    });
  if (!isBatchable(automation.actions))
    return runAutomation(automation, { taskIds, actor, now: input.now });

  const matching = await matchingTaskIds(
    automation,
    taskIds,
    input.workspaceId,
    input.userId,
    input.now ?? new Date(),
  );
  // Sorting covers the column even when no task matched the filter.
  const sorts = automation.actions.some((a) => a.type === "sort_column");
  if (matching.length === 0 && !sorts)
    return runAutomation(automation, { taskIds: [], actor, now: input.now });
  return runBoardBatch(automation, matching, input.userId);
}

async function matchingTaskIds(
  automation: {
    projectId: string;
    conditions: Parameters<typeof evaluateConditions>[1];
  },
  taskIds: string[],
  workspaceId: string,
  userId: string,
  now: Date,
): Promise<string[]> {
  const tasks = await loadProjectTasks(taskIds, automation.projectId);
  if (automation.conditions.length === 0) return tasks.map((t) => t.id);
  const matching: string[] = [];
  for (const task of tasks) {
    const subject = await loadConditionTask(task, workspaceId);
    if (
      evaluateConditions(subject, automation.conditions, {
        now,
        triggeredByUserId: userId,
        triggeredByAutomation: false,
      })
    )
      matching.push(task.id);
  }
  return matching;
}
