import type { QueryClient } from "@tanstack/react-query";
import getTask from "@/fetchers/task/get-task";
import type { ProjectWithTasks } from "@/types/project";
import { patchBoardTask } from "./patch-board-task";

function boardHasTask(board: ProjectWithTasks, taskId: string) {
  return [
    ...board.columns.flatMap((column) => column.tasks),
    ...board.plannedTasks,
    ...board.archivedTasks,
  ].some((task) => task.id === taskId);
}

/**
 * Description and comment edits change a task's attachment count without
 * touching the board payload. Refresh only that count, and only for a board
 * that is cached and shows the task.
 */
export async function refreshBoardAttachmentCount(
  queryClient: QueryClient,
  taskId: string,
) {
  const boards = queryClient
    .getQueryCache()
    .findAll({ queryKey: ["tasks"] })
    .filter((query) => {
      const board = query.state.data as ProjectWithTasks | undefined;
      return (
        query.queryKey.length === 2 && !!board && boardHasTask(board, taskId)
      );
    });
  if (!boards.length) return;
  try {
    const { attachmentCount } = await getTask(taskId, "board");
    if (attachmentCount === undefined) return;
    for (const { queryKey } of boards)
      queryClient.setQueryData<ProjectWithTasks>(queryKey, (board) =>
        board
          ? (patchBoardTask(board, taskId, {
              projectId: board.id,
              attachmentCount,
            }) ?? board)
          : board,
      );
  } catch {
    // A missed count corrects itself on the next board refresh.
  }
}
