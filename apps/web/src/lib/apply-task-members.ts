import type { QueryClient } from "@tanstack/react-query";
import type { ProjectWithTasks } from "@/types/project";
import type Task from "@/types/task";
import { patchBoardTask } from "./patch-board-task";

type TaskMember = NonNullable<Task["members"]>[number];

/**
 * Writes a task's new member list into the detail cache and into every cached
 * board that shows the task, so cards update without a refetch.
 */
export function applyTaskMembers(
  queryClient: QueryClient,
  taskId: string,
  members: TaskMember[],
) {
  queryClient.setQueryData<Task>(["task", taskId], (task) =>
    task ? { ...task, members } : task,
  );
  const memberIds = members.map((member) => member.id);
  const boards = queryClient
    .getQueryCache()
    .findAll({ queryKey: ["tasks"] })
    .filter((query) => query.queryKey.length === 2);
  for (const { queryKey } of boards) {
    queryClient.setQueryData<ProjectWithTasks>(queryKey, (board) =>
      board
        ? (patchBoardTask(board, taskId, { projectId: board.id, memberIds }) ??
          board)
        : board,
    );
  }
  queryClient.invalidateQueries({ queryKey: ["activities", taskId] });
}
