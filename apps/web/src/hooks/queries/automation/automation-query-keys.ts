import type { AutomationRunFilters } from "@/fetchers/automation/get-automation-runs";
import type { ButtonKind } from "@/fetchers/automation/types";

export const automationKeys = {
  list: (projectId: string) => ["automations", projectId] as const,
  // Under the list key, so saving or toggling an automation refreshes buttons.
  buttons: (projectId: string, kind: ButtonKind) =>
    ["automations", projectId, "buttons", kind] as const,
  allRuns: (projectId: string) => ["automation-runs", projectId] as const,
  runs: (projectId: string, filters: AutomationRunFilters) =>
    ["automation-runs", projectId, filters] as const,
};
