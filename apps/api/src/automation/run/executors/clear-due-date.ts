import updateTaskDueDate from "../../../task/controllers/update-task-due-date";
import type { AutomationAction } from "../../definition/actions";
import { type ActionExecutor, SUCCEEDED } from "../types";

type Action = Extract<AutomationAction, { type: "clear_due_date" }>;

export const clearDueDate: ActionExecutor<Action> = {
  permissions: () => ({ task: ["update"] }),
  async execute(_action, { task, actingUserId }) {
    if (!task.dueDate) return { status: "skipped", reason: "No due date" };
    await updateTaskDueDate({
      id: task.id,
      dueDate: null,
      currentUserId: actingUserId,
    });
    return SUCCEEDED;
  },
};
