import useGetProjects from "@/hooks/queries/project/use-get-projects";
import { useAutomationScope } from "./automation-references";

// The API returns only the workspace's non-archived projects this member
// can see, so nothing is filtered here.
export function useReferenceProjects(enabled = true) {
  const { workspaceId } = useAutomationScope();
  const query = useGetProjects({ workspaceId, enabled });
  return { items: query.data ?? [], isLoading: query.isLoading };
}
