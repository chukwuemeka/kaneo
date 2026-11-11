import { useQuery } from "@tanstack/react-query";
import getAutomations from "@/fetchers/automation/get-automations";
import { automationKeys } from "./automation-query-keys";

export function useGetAutomations(projectId: string) {
  return useQuery({
    queryKey: automationKeys.list(projectId),
    queryFn: () => getAutomations(projectId),
    enabled: !!projectId,
  });
}
