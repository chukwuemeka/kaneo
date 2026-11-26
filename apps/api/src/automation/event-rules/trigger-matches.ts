import type { AutomationTrigger } from "../definition/triggers";
import type { EventSubject } from "./event-subject";

/**
 * Whether an event rule's trigger, with its filters, fires for this event.
 * Integration triggers never match here: forge sync applies them itself
 * (see integration-move-column.ts), so running them again would move twice.
 */
export function triggerMatches(
  trigger: AutomationTrigger,
  subject: EventSubject,
): boolean {
  if (trigger.kind !== "event") return false;
  if (trigger.event === "integration") return false;
  if (trigger.event === "task.project_changed") {
    const change = subject.projectChange;
    if (subject.event !== "task.project_changed" || !change) return false;
    if (trigger.direction !== change.direction) return false;
    return (
      !trigger.otherProjectId ||
      trigger.otherProjectId === change.otherProjectId
    );
  }
  if (trigger.event !== "task.moved") return trigger.event === subject.event;

  if (subject.event !== "task.status_changed") return false;
  const known =
    subject.fromColumnId !== undefined && subject.toColumnId !== undefined;
  if (known && subject.fromColumnId === subject.toColumnId) return false;
  // Publishers that don't report columns only satisfy unfiltered rules.
  if (trigger.fromColumnId && trigger.fromColumnId !== subject.fromColumnId)
    return false;
  if (trigger.toColumnId && trigger.toColumnId !== subject.toColumnId)
    return false;
  return true;
}
