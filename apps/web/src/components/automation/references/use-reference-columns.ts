import { useGetColumns } from "@/hooks/queries/column/use-get-columns";
import { useAutomationScope } from "./automation-references";

// `projectId` overrides the scope's project, e.g. a move target. An empty
// override means no project is chosen yet and keeps the query disabled.
export function useReferenceColumns(enabled = true, projectId?: string) {
  const scope = useAutomationScope();
  const id = projectId ?? scope.projectId;
  // An empty id keeps the query disabled.
  const query = useGetColumns(enabled ? id : "");
  return { items: query.data ?? [], isLoading: query.isLoading };
}
