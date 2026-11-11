export type AutomationAttribution = {
  name: string;
  // "button" for card and board buttons, "rule" for event rules, "due" for
  // due-date rules, and "unknown" for activity stored before kinds were.
  source: "button" | "rule" | "due" | "unknown";
};

const SOURCES: Record<string, AutomationAttribution["source"]> = {
  manual_card: "button",
  manual_board: "button",
  event: "rule",
  due_relative: "due",
};

/**
 * The rule or button that made a change, as the API tags it on activity
 * written during an automation run (`eventData.automation`).
 */
export function automationAttribution(
  eventData: unknown,
): AutomationAttribution | null {
  if (!eventData || typeof eventData !== "object") return null;
  const automation = (eventData as { automation?: unknown }).automation;
  if (!automation || typeof automation !== "object") return null;
  const { name, kind } = automation as { name?: unknown; kind?: unknown };
  if (typeof name !== "string" || !name.trim()) return null;
  return {
    name,
    source: (typeof kind === "string" && SOURCES[kind]) || "unknown",
  };
}

/** Whether the rule itself is the line's actor rather than a member. */
export function ruleIsActor(
  attribution: AutomationAttribution,
  hasUser: boolean,
): boolean {
  if (attribution.source === "button") return false;
  if (attribution.source === "unknown") return !hasUser;
  return true;
}
