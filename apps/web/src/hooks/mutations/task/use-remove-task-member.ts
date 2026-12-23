import { useMutation, useQueryClient } from "@tanstack/react-query";
import removeTaskMember from "@/fetchers/task/remove-task-member";
import { applyTaskMembers } from "@/lib/apply-task-members";

export function useRemoveTaskMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ taskId, userId }: { taskId: string; userId: string }) =>
      removeTaskMember(taskId, userId),
    onSuccess: ({ members }, { taskId }) =>
      applyTaskMembers(queryClient, taskId, members),
  });
}
