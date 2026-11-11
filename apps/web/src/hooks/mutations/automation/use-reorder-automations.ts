import { useMutation, useQueryClient } from "@tanstack/react-query";
import reorderAutomations from "@/fetchers/automation/reorder-automations";
import type { Automation } from "@/fetchers/automation/types";
import { automationKeys } from "@/hooks/queries/automation/automation-query-keys";

export function useReorderAutomations(projectId: string) {
  const queryClient = useQueryClient();
  const queryKey = automationKeys.list(projectId);

  return useMutation({
    mutationFn: (positions: { id: string; position: number }[]) =>
      reorderAutomations(projectId, positions),
    onMutate: async (positions) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<Automation[]>(queryKey);
      const byId = new Map(positions.map((item) => [item.id, item.position]));
      queryClient.setQueryData<Automation[]>(queryKey, (list) =>
        list
          ?.map((item) => ({
            ...item,
            position: byId.get(item.id) ?? item.position,
          }))
          .sort((a, b) => a.position - b.position),
      );
      return { previous };
    },
    onError: (_error, _variables, context) => {
      queryClient.setQueryData(queryKey, context?.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });
}
