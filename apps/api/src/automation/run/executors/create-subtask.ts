import createTaskRelation from "../../../task-relation/controllers/create-task-relation";
import createTask from "../../../task/controllers/create-task";
import type { AutomationAction } from "../../definition/actions";
import { renderTemplate } from "../../render-template";
import { type ActionExecutor, SUCCEEDED } from "../types";
import { firstColumnSlug } from "./first-column";

type Action = Extract<AutomationAction, { type: "create_subtask" }>;

export const createSubtask: ActionExecutor<Action> = {
  permissions: () => ({ task: ["create", "update"] }),
  async execute(action, { task, workspaceId, actingUserId, vars }) {
    const subtask = await createTask({
      projectId: task.projectId,
      currentUserId: actingUserId,
      title: renderTemplate(action.titleTemplate, vars),
      status: await firstColumnSlug(task.projectId),
    });
    // Subtasks are a `subtask` relation from parent to child.
    await createTaskRelation({
      sourceTaskId: task.id,
      targetTaskId: subtask.id,
      relationType: "subtask",
      userId: actingUserId,
      workspaceId,
    });
    return SUCCEEDED;
  },
};
