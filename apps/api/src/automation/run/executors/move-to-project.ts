import { and, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../../database";
import { columnTable } from "../../../database/schema";
import moveTask from "../../../task/controllers/move-task";
import type { AutomationAction } from "../../definition/actions";
import { type ActionExecutor, AutomationStepError, SUCCEEDED } from "../types";

type Action = Extract<AutomationAction, { type: "move_to_project" }>;

export const moveToProject: ActionExecutor<Action> = {
  permissions: () => ({ task: ["update"] }),
  async execute(action, { task, actingUserId }) {
    if (task.projectId === action.targetProjectId)
      return { status: "skipped", reason: "Already in that project" };

    let destinationStatus: string | undefined;
    if (action.targetColumnId) {
      const column = await db.query.columnTable.findFirst({
        columns: { slug: true },
        where: and(
          eq(columnTable.id, action.targetColumnId),
          eq(columnTable.projectId, action.targetProjectId),
        ),
      });
      if (!column) throw new AutomationStepError("Column not found");
      destinationStatus = column.slug;
    }

    try {
      await moveTask({
        taskId: task.id,
        destinationProjectId: action.targetProjectId,
        destinationStatus,
        currentUserId: actingUserId,
      });
    } catch (error) {
      if (error instanceof HTTPException) {
        // The run log stores the message verbatim; a 403 would reveal that a
        // project the runner cannot see exists.
        if (error.status === 403 || error.status === 404)
          throw new AutomationStepError("Project not found");
        if (error.status === 409) throw new AutomationStepError(error.message);
      }
      throw error;
    }
    return SUCCEEDED;
  },
};
