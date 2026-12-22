import { useMutation, useQueryClient } from "@tanstack/react-query";
import { refreshBoardAttachmentCount } from "@/lib/refresh-board-attachment-count";
import updateComment from "@/fetchers/comment/update-comment";

function useUpdateComment(taskId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateComment,
    onSuccess: () => {
      if (taskId) void refreshBoardAttachmentCount(queryClient, taskId);
      void queryClient.invalidateQueries({ queryKey: ["workspace-activity"] });
    },
  });
}

export default useUpdateComment;
