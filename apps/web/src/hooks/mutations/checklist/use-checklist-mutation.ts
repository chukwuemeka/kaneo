import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { checklistsQueryKey } from "@/hooks/queries/checklist/use-checklists";
import { toast } from "@/lib/toast";
import type { Checklist } from "@/types/checklist";

// Responses can arrive out of order, so they never replace the cache. Each
// mutation patches the cache optimistically, and the list is refetched once
// the last pending checklist mutation for the task settles.
export default function useChecklistMutation<
  TVariables extends { taskId: string },
>(
  mutationFn: (variables: TVariables) => Promise<unknown>,
  patch?: (lists: Checklist[], variables: TVariables) => Checklist[],
) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  return useMutation({
    mutationKey: ["checklist-mutation"],
    mutationFn,
    onMutate: async (variables) => {
      const queryKey = checklistsQueryKey(variables.taskId);
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<Checklist[]>(queryKey);
      if (patch && previous) {
        queryClient.setQueryData(queryKey, patch(previous, variables));
      }
      return { previous };
    },
    onError: (_error, variables, context) => {
      if (context?.previous && !hasOtherPending(variables.taskId)) {
        queryClient.setQueryData(
          checklistsQueryKey(variables.taskId),
          context.previous,
        );
      }
      toast.error(t("tasks:checklists.saveError"));
    },
    onSettled: (_data, _error, variables) => {
      if (hasOtherPending(variables.taskId)) return;
      void queryClient.invalidateQueries({
        queryKey: checklistsQueryKey(variables.taskId),
      });
    },
  });

  // The settling mutation still counts as pending while its callbacks run.
  function hasOtherPending(taskId: string) {
    return (
      queryClient.isMutating({
        mutationKey: ["checklist-mutation"],
        predicate: (mutation) =>
          (mutation.state.variables as { taskId?: string } | undefined)
            ?.taskId === taskId,
      }) > 1
    );
  }
}
