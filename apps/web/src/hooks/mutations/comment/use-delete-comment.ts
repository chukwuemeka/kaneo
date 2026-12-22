import { useMutation, useQueryClient } from "@tanstack/react-query";
import { refreshBoardAttachmentCount } from "@/lib/refresh-board-attachment-count";
import deleteComment from "@/fetchers/comment/delete-comment";

function useDeleteComment(taskId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteComment,
    onSuccess: () => {
      void refreshBoardAttachmentCount(queryClient, taskId);
      queryClient.invalidateQueries({ queryKey: ["activities", taskId] });
      void queryClient.invalidateQueries({ queryKey: ["workspace-activity"] });
    },
  });
}

export default useDeleteComment;
