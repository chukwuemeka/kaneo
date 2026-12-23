import { useMutation, useQueryClient } from "@tanstack/react-query";
import addTaskMember from "@/fetchers/task/add-task-member";
import { applyTaskMembers } from "@/lib/apply-task-members";

export function useAddTaskMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ taskId, userId }: { taskId: string; userId: string }) =>
      addTaskMember(taskId, userId),
    onSuccess: ({ members }, { taskId }) =>
      applyTaskMembers(queryClient, taskId, members),
  });
}
