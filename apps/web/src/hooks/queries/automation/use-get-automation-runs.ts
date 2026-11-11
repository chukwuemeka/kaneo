import { useInfiniteQuery } from "@tanstack/react-query";
import getAutomationRuns, {
  AUTOMATION_RUN_PAGE_SIZE,
  type AutomationRunFilters,
} from "@/fetchers/automation/get-automation-runs";
import { automationKeys } from "./automation-query-keys";

export function useGetAutomationRuns(
  projectId: string,
  filters: AutomationRunFilters,
  { enabled = true }: { enabled?: boolean } = {},
) {
  return useInfiniteQuery({
    queryKey: automationKeys.runs(projectId, filters),
    queryFn: ({ pageParam }) =>
      getAutomationRuns(projectId, filters, pageParam),
    initialPageParam: undefined as string | undefined,
    // The API pages by the last run id seen; a short page is the last one.
    getNextPageParam: (page) =>
      page.length < AUTOMATION_RUN_PAGE_SIZE ? undefined : page.at(-1)?.id,
    enabled: enabled && !!projectId,
  });
}
