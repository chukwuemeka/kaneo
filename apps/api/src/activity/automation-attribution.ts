import { eventContext } from "../events/event-context";

/**
 * Tags activity written while an automation runs with the rule that made the
 * change, so the feed can say "Rule X moved this" instead of crediting only
 * the member who triggered or clicked it.
 */
export function withAutomationAttribution(
  eventData: Record<string, unknown> | null | undefined,
): Record<string, unknown> | null {
  const automation = eventContext.getStore()?.automation;
  if (!automation) return eventData ?? null;
  return {
    ...eventData,
    automation: {
      id: automation.id,
      name: automation.name,
      ...(automation.kind ? { kind: automation.kind } : {}),
    },
  };
}
