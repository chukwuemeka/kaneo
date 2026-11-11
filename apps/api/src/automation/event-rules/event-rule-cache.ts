import type { AutomationTrigger } from "../definition/triggers";
import type { RunnableAutomation } from "../run";

export type EventRule = RunnableAutomation & { trigger: AutomationTrigger };

// Projects with cached rules; past this the cache starts over.
const MAX_PROJECTS = 1000;
// Safety net for a missed invalidation (for example a Redis outage).
export const EVENT_RULE_CACHE_TTL_MS = 60_000;

/**
 * Enabled event rules per project, in run order. Loaded on first use and
 * dropped on `automation.changed` or after the TTL, so a board move costs no
 * query once the project's rules are known.
 */
export function createEventRuleCache(
  load: (projectId: string) => Promise<EventRule[]>,
  now: () => number = Date.now,
) {
  const entries = new Map<
    string,
    { rules: Promise<EventRule[]>; loadedAt: number }
  >();

  return {
    get(projectId: string): Promise<EventRule[]> {
      const cached = entries.get(projectId);
      if (cached && now() - cached.loadedAt < EVENT_RULE_CACHE_TTL_MS)
        return cached.rules;
      if (entries.size >= MAX_PROJECTS) entries.clear();
      const entry = { rules: load(projectId), loadedAt: now() };
      entries.set(projectId, entry);
      // A failed load must not stick.
      entry.rules.catch(() => {
        if (entries.get(projectId) === entry) entries.delete(projectId);
      });
      return entry.rules;
    },
    invalidate(projectId: string) {
      entries.delete(projectId);
    },
  };
}
