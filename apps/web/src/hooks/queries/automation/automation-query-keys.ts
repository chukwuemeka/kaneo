import type { AutomationRunFilters } from "@/fetchers/automation/get-automation-runs";

export const automationKeys = {
  list: (projectId: string) => ["automations", projectId] as const,
  allRuns: (projectId: string) => ["automation-runs", projectId] as const,
  runs: (projectId: string, filters: AutomationRunFilters) =>
    ["automation-runs", projectId, filters] as const,
};
