import { HTTPException } from "hono/http-exception";
import { loadRunnableButton } from "./load-runnable-button";
import { matchingTaskIds } from "./matching-task-ids";
import { resolveBoardTasks } from "./resolve-run-tasks";
import type { RunButtonInput } from "./run-button";

/**
 * How many tasks a board button would change, without running it: the same
 * checks and task resolution as a run, then the button's conditions. It
 * writes nothing and does not count against the board-run rate limit.
 */
export async function countBoardMatches(
  input: RunButtonInput,
): Promise<{ taskCount: number; matchingCount: number }> {
  const automation = await loadRunnableButton(input);
  if (automation.kind !== "manual_board")
    throw new HTTPException(400, {
      message: "Only board buttons can be counted",
    });
  const taskIds = await resolveBoardTasks(
    automation.projectId,
    input.workspaceId,
    input.target,
  );
  const matching = await matchingTaskIds(
    automation,
    taskIds,
    input.workspaceId,
    input.userId,
    input.now ?? new Date(),
  );
  return { taskCount: taskIds.length, matchingCount: matching.length };
}
