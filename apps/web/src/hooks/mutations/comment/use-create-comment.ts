import { useMutation, useQueryClient } from "@tanstack/react-query";
import { refreshBoardAttachmentCount } from "@/lib/refresh-board-attachment-count";
import createComment from "@/fetchers/comment/create-comment";

function useCreateComment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createComment,
    onSuccess: (_, { taskId }) => {
      void refreshBoardAttachmentCount(queryClient, taskId);
      void queryClient.invalidateQueries({ queryKey: ["workspace-activity"] });
    },
  });
}

export default useCreateComment;
