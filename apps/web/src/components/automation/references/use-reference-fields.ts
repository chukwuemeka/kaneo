import useGetCustomFieldsByProject from "@/hooks/queries/custom-field/use-get-custom-fields-by-project";
import { useAutomationScope } from "./automation-references";

export function useReferenceFields(enabled = true) {
  const { projectId } = useAutomationScope();
  const query = useGetCustomFieldsByProject(enabled ? projectId : "");
  return { items: query.data ?? [], isLoading: query.isLoading };
}
