import useGetProjectMembers from "@/hooks/queries/workspace-users/use-get-project-members";
import { useAutomationScope } from "./automation-references";

export function useReferenceMembers(enabled = true) {
  const { projectId, workspaceId } = useAutomationScope();
  const query = useGetProjectMembers({
    workspaceId,
    projectId: enabled ? projectId : "",
  });
  return { items: query.data ?? [], isLoading: query.isLoading };
}
