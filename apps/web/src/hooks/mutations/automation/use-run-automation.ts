import { useMutation, useQueryClient } from "@tanstack/react-query";
import runAutomation from "@/fetchers/automation/run-automation";
import type { RunAutomationTarget } from "@/fetchers/automation/types";
import { isProjectSocketOpen } from "@/lib/project-socket-status";
import { automationKeys } from "@/hooks/queries/automation/automation-query-keys";

export function useRunAutomation(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, target }: { id: string; target: RunAutomationTarget }) =>
      runAutomation(id, target),
    onSettled: (_data, _error, { target }) => {
      // Board runs publish one tasks.batch_updated, which refetches the board
      // over the socket; refetch here only when the socket isn't open.
      if (target.taskId) {
        void queryClient.invalidateQueries({
          queryKey: ["task", target.taskId],
        });
        void queryClient.invalidateQueries({
          queryKey: ["activities", target.taskId],
        });
      } else if (!isProjectSocketOpen(projectId)) {
        void queryClient.invalidateQueries({ queryKey: ["tasks", projectId] });
      }
      void queryClient.invalidateQueries({
        queryKey: automationKeys.allRuns(projectId),
      });
    },
  });
}
