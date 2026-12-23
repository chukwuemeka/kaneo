import type { ProjectWithTasks } from "@/types/project";

export function applyColumnWatch(
  board: ProjectWithTasks,
  columnId: string,
  watching: boolean,
): ProjectWithTasks {
  return {
    ...board,
    columns: board.columns.map((column) =>
      column.columnId === columnId ? { ...column, watching } : column,
    ),
  };
}
