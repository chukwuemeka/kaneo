import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import setColumnWatch from "@/fetchers/column/set-column-watch";
import { toast } from "@/lib/toast";
import type { ProjectWithTasks } from "@/types/project";
import { applyColumnWatch } from "./apply-column-watch";

export function useSetColumnWatch() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  return useMutation({
    mutationFn: ({
      columnId,
      watching,
    }: {
      projectId: string;
      columnId: string;
      watching: boolean;
    }) => setColumnWatch(columnId, watching),
    onSuccess: ({ watching }, { projectId, columnId }) => {
      queryClient.setQueryData<ProjectWithTasks>(
        ["tasks", projectId],
        (board) =>
          board ? applyColumnWatch(board, columnId, watching) : board,
      );
    },
    onError: (error) => {
      toast.error(
        error instanceof Error && error.message
          ? error.message
          : t("tasks:kanban.watch.error"),
      );
    },
  });
}
