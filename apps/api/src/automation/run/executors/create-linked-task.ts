import { and, eq } from "drizzle-orm";
import db from "../../../database";
import { projectTable } from "../../../database/schema";
import { canAccessProject } from "../../../project-access/can-access-project";
import createTaskRelation from "../../../task-relation/controllers/create-task-relation";
import createTask from "../../../task/controllers/create-task";
import type { AutomationAction } from "../../definition/actions";
import { renderTemplate } from "../../render-template";
import { type ActionExecutor, AutomationStepError, SUCCEEDED } from "../types";
import { firstColumnSlug } from "./first-column";

type Action = Extract<AutomationAction, { type: "create_linked_task" }>;

export const createLinkedTask: ActionExecutor<Action> = {
  permissions: () => ({ task: ["create", "update"] }),
  async execute(action, { task, workspaceId, actingUserId, vars }) {
    const projectId = action.targetProjectId ?? task.projectId;
    const project = await db.query.projectTable.findFirst({
      columns: { id: true },
      where: and(
        eq(projectTable.id, projectId),
        eq(projectTable.workspaceId, workspaceId),
      ),
    });
    // createTask does not check project access, so a private target project
    // must be refused here, before anything is written.
    if (!project || !(await canAccessProject(actingUserId, projectId)))
      throw new AutomationStepError("Project not found");

    const linked = await createTask({
      projectId,
      currentUserId: actingUserId,
      title: renderTemplate(action.titleTemplate, vars),
      status: await firstColumnSlug(projectId),
    });
    // The rule's task blocks (or relates to) the new one.
    await createTaskRelation({
      sourceTaskId: task.id,
      targetTaskId: linked.id,
      relationType: action.relationType,
      userId: actingUserId,
      workspaceId,
    });
    return SUCCEEDED;
  },
};
