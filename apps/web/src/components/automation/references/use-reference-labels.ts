import useGetLabelsByWorkspace from "@/hooks/queries/label/use-get-labels-by-workspace";
import { useAutomationScope } from "./automation-references";

// `all` includes task-scoped and deleting labels, for naming old references;
// `items` holds only the workspace labels a rule may pick.
export function useReferenceLabels(enabled = true) {
  const { workspaceId } = useAutomationScope();
  const query = useGetLabelsByWorkspace(enabled ? workspaceId : "");
  const all = query.data ?? [];
  return {
    all,
    items: all.filter(
      (label) => label.taskId === null && !label.deletionStartedAt,
    ),
    isLoading: query.isLoading,
  };
}
