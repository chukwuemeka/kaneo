/**
 * The rule or button that made a change, as the API tags it on activity
 * written during an automation run (`eventData.automation`).
 */
export function automationAttribution(eventData: unknown): string | null {
  if (!eventData || typeof eventData !== "object") return null;
  const automation = (eventData as { automation?: unknown }).automation;
  if (!automation || typeof automation !== "object") return null;
  const name = (automation as { name?: unknown }).name;
  return typeof name === "string" && name.trim() ? name : null;
}
