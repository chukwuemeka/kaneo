import { useMutation, useQueryClient } from "@tanstack/react-query";
import deleteAutomation from "@/fetchers/automation/delete-automation";
import { automationKeys } from "@/hooks/queries/automation/automation-query-keys";

export function useDeleteAutomation(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteAutomation(id),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: automationKeys.list(projectId),
        }),
        queryClient.invalidateQueries({
          queryKey: automationKeys.allRuns(projectId),
        }),
      ]),
  });
}
