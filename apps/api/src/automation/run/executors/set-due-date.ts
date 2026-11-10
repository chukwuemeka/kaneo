import updateTaskDueDate from "../../../task/controllers/update-task-due-date";
import type { AutomationAction } from "../../definition/actions";
import { resolveRelativeDate } from "../../resolve-relative-date";
import { type ActionExecutor, AutomationStepError, SUCCEEDED } from "../types";

type Action = Extract<AutomationAction, { type: "set_due_date" }>;

const DAY_MS = 86_400_000;

// Due dates are day-start timestamps, due until the day ends (see
// scheduler/reminder-timing.ts). Whole-day offsets land on a day start;
// minute and hour offsets keep their exact time.
function toDayStart(date: Date): Date {
  return new Date(Math.floor(date.getTime() / DAY_MS) * DAY_MS);
}

function snap(offset: string, date: Date): Date {
  return /[dw]$/.test(offset) ? toDayStart(date) : date;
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
    return snap(due.offset, resolveRelativeDate(due.offset, currentDueDate));
  }
  return snap(due.offset, resolveRelativeDate(due.offset, now));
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
