import { useMutation, useQueryClient } from "@tanstack/react-query";
import runAutomation from "@/fetchers/automation/run-automation";
import type { RunAutomationTarget } from "@/fetchers/automation/types";
import { automationKeys } from "@/hooks/queries/automation/automation-query-keys";

export function useRunAutomation(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, target }: { id: string; target: RunAutomationTarget }) =>
      runAutomation(id, target),
    onSettled: (_data, _error, { target }) => {
      // The WebSocket brings the board up to date; these cover the
      // runner's own views if the socket is down, and the run log.
      if (target.taskId) {
        void queryClient.invalidateQueries({
          queryKey: ["task", target.taskId],
        });
        void queryClient.invalidateQueries({
          queryKey: ["activities", target.taskId],
        });
      } else {
        void queryClient.invalidateQueries({ queryKey: ["tasks", projectId] });
      }
      void queryClient.invalidateQueries({
        queryKey: automationKeys.allRuns(projectId),
      });
    },
  });
}
