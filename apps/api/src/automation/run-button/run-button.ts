import { HTTPException } from "hono/http-exception";
import type { PermissionMap } from "../../utils/role-permissions";
import { type RunSummary, runAutomation } from "../run";
import { isBatchable } from "./batchable";
import { boardRunLimiter } from "./board-rate-limit";
import { runBoardBatch } from "./board-batch";
import { loadRunnableButton } from "./load-runnable-button";
import { matchingTaskIds } from "./matching-task-ids";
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
  const automation = await loadRunnableButton(input);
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
  // Like the runner: no matching task means a skipped run, sort included.
  if (matching.length === 0)
    return runAutomation(automation, { taskIds: [], actor, now: input.now });
  return runBoardBatch(automation, matching, input.userId);
}
