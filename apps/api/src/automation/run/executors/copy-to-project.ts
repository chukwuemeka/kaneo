import { HTTPException } from "hono/http-exception";
import duplicateTask from "../../../task/controllers/duplicate-task";
import type { AutomationAction } from "../../definition/actions";
import { type ActionExecutor, AutomationStepError, SUCCEEDED } from "../types";

type Action = Extract<AutomationAction, { type: "copy_to_project" }>;

export const copyToProject: ActionExecutor<Action> = {
  permissions: () => ({ task: ["create"] }),
  async execute(action, { task, actingUserId }) {
    if (task.projectId === action.projectId)
      throw new AutomationStepError("Choose a different project to copy to");

    try {
      // Subtask parent links are never copied across projects, so the copy
      // needs only task:create.
      await duplicateTask({
        taskId: task.id,
        currentUserId: actingUserId,
        canUpdateTasks: false,
        destination: {
          projectId: action.projectId,
          columnId: action.columnId,
        },
      });
    } catch (error) {
      if (error instanceof HTTPException) {
        // The run log stores the message verbatim; a 403 would reveal that a
        // project the runner cannot see exists.
        if (error.status === 403 || error.status === 404)
          throw new AutomationStepError("Project not found");
        if (error.status === 400 || error.status === 409)
          throw new AutomationStepError(error.message);
      }
      throw error;
    }
    return SUCCEEDED;
  },
};
