import updateTaskPriority from "../../../task/controllers/update-task-priority";
import type { AutomationAction } from "../../definition/actions";
import { type ActionExecutor, SUCCEEDED } from "../types";

type Action = Extract<AutomationAction, { type: "set_priority" }>;

export const setPriority: ActionExecutor<Action> = {
  permissions: () => ({ task: ["update"] }),
  async execute(action, { task, actingUserId }) {
    if (task.priority === action.priority)
      return { status: "skipped", reason: "Priority unchanged" };
    await updateTaskPriority({
      id: task.id,
      priority: action.priority,
      currentUserId: actingUserId,
    });
    return SUCCEEDED;
  },
};
