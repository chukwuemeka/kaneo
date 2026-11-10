import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { checklistsQueryKey } from "@/hooks/queries/checklist/use-checklists";
import { toast } from "@/lib/toast";
import type { Checklist } from "@/types/checklist";

// Every checklist route responds with the task's full checklist list, so one
// hook covers all mutations: it replaces the cached list with the response.
export default function useChecklistMutation<
  TVariables extends { taskId: string },
>(mutationFn: (variables: TVariables) => Promise<unknown>) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  return useMutation({
    mutationFn,
    onSuccess: (data, variables) => {
      queryClient.setQueryData(
        checklistsQueryKey(variables.taskId),
        data as Checklist[],
      );
    },
    onError: () => {
      toast.error(t("tasks:checklists.saveError"));
      void queryClient.invalidateQueries({ queryKey: ["checklists"] });
    },
  });
}
