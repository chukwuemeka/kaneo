import type { AutomationTrigger } from "../definition/triggers";
import type { RunnableAutomation } from "../run";

export type EventRule = RunnableAutomation & { trigger: AutomationTrigger };

// Projects with cached rules; past this the cache starts over.
const MAX_PROJECTS = 1000;

/**
 * Enabled event rules per project, in run order. Loaded on first use and
 * dropped on `automation.changed`, so a board move costs no query once the
 * project's rules are known.
 */
export function createEventRuleCache(
  load: (projectId: string) => Promise<EventRule[]>,
) {
  const entries = new Map<string, Promise<EventRule[]>>();

  return {
    get(projectId: string): Promise<EventRule[]> {
      const cached = entries.get(projectId);
      if (cached) return cached;
      if (entries.size >= MAX_PROJECTS) entries.clear();
      const loading = load(projectId);
      entries.set(projectId, loading);
      // A failed load must not stick.
      loading.catch(() => {
        if (entries.get(projectId) === loading) entries.delete(projectId);
      });
      return loading;
    },
    invalidate(projectId: string) {
      entries.delete(projectId);
    },
  };
}
