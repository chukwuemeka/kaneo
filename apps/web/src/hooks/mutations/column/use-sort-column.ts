import { useMutation, useQueryClient } from "@tanstack/react-query";
import { applyBoardReorder } from "@/components/kanban-board/apply-reorder";
import sortColumn, {
  type SortColumnInput,
} from "@/fetchers/column/sort-column";
import { markBoardCacheChanged } from "@/lib/board-cache-version";
import type { ProjectWithTasks } from "@/types/project";

export function useSortColumn() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      columnId,
      ...input
    }: SortColumnInput & { projectId: string; columnId: string }) =>
      sortColumn(columnId, {
        by: input.by,
        direction: input.direction,
        fieldId: input.fieldId,
      }),
    onSuccess: ({ tasks }, { projectId }) => {
      const queryKey = ["tasks", projectId];
      markBoardCacheChanged(queryClient, projectId);
      const board = queryClient.getQueryData<ProjectWithTasks>(queryKey);
      if (!board) {
        void queryClient.invalidateQueries({ queryKey });
        return;
      }
      queryClient.setQueryData(queryKey, applyBoardReorder(board, tasks));
    },
  });
}
