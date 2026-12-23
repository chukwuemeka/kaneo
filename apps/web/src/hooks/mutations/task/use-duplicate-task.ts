import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { CopyPlusIcon } from "lucide-react";
import { invalidateMyWork } from "@/lib/invalidate-my-work";
import { useTranslation } from "react-i18next";
import duplicateTask from "@/fetchers/task/duplicate-task";
import { getTaskPath } from "@/lib/task-link";
import { toast } from "@/lib/toast";

type DuplicateTaskVariables = Parameters<typeof duplicateTask>[0] & {
  // Set when copying to another project, so the toast can link to the copy.
  workspaceId?: string;
};

export function useDuplicateTask() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  return useMutation({
    mutationFn: ({
      workspaceId: _workspaceId,
      ...input
    }: DuplicateTaskVariables) => duplicateTask(input),
    onSuccess: (task, { destinationProjectId, workspaceId }) => {
      invalidateMyWork(queryClient);
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      if (destinationProjectId && workspaceId) {
        toast.success(t("tasks:copyToProject.success"), {
          icon: CopyPlusIcon,
          action: {
            label: t("tasks:copyToProject.open"),
            onClick: () =>
              void navigate({
                to: getTaskPath({
                  workspaceId,
                  projectId: task.projectId,
                  taskId: task.id,
                }),
              }),
          },
        });
      } else {
        toast.success(t("tasks:duplicate.success"), { icon: CopyPlusIcon });
      }
      queryClient.invalidateQueries({
        queryKey: ["tasks", task.projectId],
      });
      // Duplicating a subtask attaches the copy to the same parents, so any open
      // relation list is stale even though the copy is not the task we know about.
      queryClient.invalidateQueries({
        queryKey: ["task-relations"],
      });
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : t("tasks:duplicate.error"),
      );
    },
  });
}
