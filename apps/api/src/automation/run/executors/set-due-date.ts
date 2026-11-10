import updateTaskDueDate from "../../../task/controllers/update-task-due-date";
import type { AutomationAction } from "../../definition/actions";
import { resolveRelativeDate } from "../../resolve-relative-date";
import { type ActionExecutor, AutomationStepError, SUCCEEDED } from "../types";

type Action = Extract<AutomationAction, { type: "set_due_date" }>;

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

/**
 * The latest instant at or before `date` whose time of day matches `anchor`.
 * The web stores a due date as the member's local midnight, so an existing
 * due date tells us where their day starts. Without one we fall back to UTC
 * midnight, since stored due dates carry no time zone (#1783).
 *
 * A daylight saving change moves local midnight by an hour, so a result
 * within an hour of the next boundary belongs to that next day.
 */
export function alignToDayStart(date: Date, anchor: Date | null): Date {
  const offset = anchor ? ((anchor.getTime() % DAY_MS) + DAY_MS) % DAY_MS : 0;
  const days = Math.floor((date.getTime() - offset) / DAY_MS);
  const start = days * DAY_MS + offset;
  const nearNext = date.getTime() - start >= DAY_MS - HOUR_MS;
  return new Date(nearNext ? start + DAY_MS : start);
}

export function resolveDueDate(
  due: Action["due"],
  currentDueDate: Date | null,
  now: Date,
): Date {
  if (due.mode === "absolute") return new Date(due.date);
  if (due.from === "due_date") {
    if (!currentDueDate)
      throw new AutomationStepError("The task has no due date to offset");
    // Whole days from a day start land on a day start.
    return resolveRelativeDate(due.offset, currentDueDate);
  }
  return alignToDayStart(resolveRelativeDate(due.offset, now), currentDueDate);
}

export const setDueDate: ActionExecutor<Action> = {
  permissions: () => ({ task: ["update"] }),
  async execute(action, { task, actingUserId, now }) {
    const dueDate = resolveDueDate(action.due, task.dueDate, now);
    if (task.dueDate?.getTime() === dueDate.getTime())
      return { status: "skipped", reason: "Due date unchanged" };
    await updateTaskDueDate({
      id: task.id,
      dueDate,
      currentUserId: actingUserId,
    });
    return SUCCEEDED;
  },
};
