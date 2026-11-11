import { useMutation, useQueryClient } from "@tanstack/react-query";
import setAutomationEnabled from "@/fetchers/automation/set-automation-enabled";
import type { Automation } from "@/fetchers/automation/types";
import { automationKeys } from "@/hooks/queries/automation/automation-query-keys";

export function useSetAutomationEnabled(projectId: string) {
  const queryClient = useQueryClient();
  const queryKey = automationKeys.list(projectId);

  return useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      setAutomationEnabled(id, enabled),
    onMutate: async ({ id, enabled }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<Automation[]>(queryKey);
      queryClient.setQueryData<Automation[]>(queryKey, (list) =>
        list?.map((item) => (item.id === id ? { ...item, enabled } : item)),
      );
      return { previous };
    },
    onError: (_error, _variables, context) => {
      queryClient.setQueryData(queryKey, context?.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });
}
