import updateTaskAssignee from "../../../task/controllers/update-task-assignee";
import type { AutomationAction } from "../../definition/actions";
import { type ActionExecutor, SUCCEEDED } from "../types";

type Action = Extract<AutomationAction, { type: "unassign" }>;

export const unassign: ActionExecutor<Action> = {
  permissions: () => ({ task: ["assign"] }),
  async execute(_action, { task, actingUserId }) {
    if (!task.userId) return { status: "skipped", reason: "Not assigned" };
    await updateTaskAssignee({
      id: task.id,
      userId: null,
      currentUserId: actingUserId,
    });
    return SUCCEEDED;
  },
};
