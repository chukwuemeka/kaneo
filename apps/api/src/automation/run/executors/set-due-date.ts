import updateTaskDueDate from "../../../task/controllers/update-task-due-date";
import type { AutomationAction } from "../../definition/actions";
import { resolveRelativeDate } from "../../resolve-relative-date";
import { type ActionExecutor, AutomationStepError, SUCCEEDED } from "../types";

type Action = Extract<AutomationAction, { type: "set_due_date" }>;

export function resolveDueDate(
  due: Action["due"],
  currentDueDate: Date | null,
  now: Date,
): Date {
  if (due.mode === "absolute") return new Date(due.date);
  if (due.from === "due_date") {
    if (!currentDueDate)
      throw new AutomationStepError("The task has no due date to offset");
    return resolveRelativeDate(due.offset, currentDueDate);
  }
  return resolveRelativeDate(due.offset, now);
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
