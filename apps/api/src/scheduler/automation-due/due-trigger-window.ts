import { resolveRelativeDate } from "../../automation/resolve-relative-date";
import { DUE_DATE_DURATION_MS } from "../reminder-timing";

// The job runs every 5 minutes. A day of lookback lets ticks catch up after
// an outage or a backlog; the ledger keeps each due date from firing twice.
export const DUE_TRIGGER_LOOKBACK_MS = 24 * 60 * 60 * 1000;

/**
 * When a `due_relative` rule fires for a stored due date. Like reminders,
 * offsets count from the end of the due day: "-1d" fires when one day is
 * left, "+1h" an hour after the task became overdue.
 */
export function dueTriggerFireAt(offset: string, dueDate: Date): Date {
  return resolveRelativeDate(
    offset,
    new Date(dueDate.getTime() + DUE_DATE_DURATION_MS),
  );
}

/**
 * The stored due dates whose fire time falls in (now - lookback, now] and is
 * no earlier than `armedAt`, expressed on the `task.due_date` column so the
 * query can use its index. Empty when start >= end.
 */
export function dueTriggerWindow({
  offset,
  now,
  armedAt,
  lookbackMs = DUE_TRIGGER_LOOKBACK_MS,
}: {
  offset: string;
  now: Date;
  armedAt?: Date;
  lookbackMs?: number;
}): { start: Date; end: Date } {
  const shift = dueTriggerFireAt(offset, new Date(0)).getTime();
  const end = now.getTime() - shift;
  const lookbackStart = end - lookbackMs;
  // The window's start is exclusive, so step back 1ms to keep armedAt itself.
  const armedStart = armedAt ? armedAt.getTime() - shift - 1 : -Infinity;
  return {
    start: new Date(Math.max(lookbackStart, armedStart)),
    end: new Date(end),
  };
}
