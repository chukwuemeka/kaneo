import { useGetColumns } from "@/hooks/queries/column/use-get-columns";
import { useAutomationScope } from "./automation-references";

export function useReferenceColumns(enabled = true) {
  const { projectId } = useAutomationScope();
  // An empty id keeps the query disabled.
  const query = useGetColumns(enabled ? projectId : "");
  return { items: query.data ?? [], isLoading: query.isLoading };
}
