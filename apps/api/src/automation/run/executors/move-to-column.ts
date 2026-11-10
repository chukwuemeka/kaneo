import { and, eq } from "drizzle-orm";
import db from "../../../database";
import { columnTable } from "../../../database/schema";
import updateTaskStatus from "../../../task/controllers/update-task-status";
import type { AutomationAction } from "../../definition/actions";
import { type ActionExecutor, AutomationStepError, SUCCEEDED } from "../types";

type Action = Extract<AutomationAction, { type: "move_to_column" }>;

export const moveToColumn: ActionExecutor<Action> = {
  permissions: () => ({ task: ["update"] }),
  async execute(action, { task, actingUserId }) {
    const column = await db.query.columnTable.findFirst({
      columns: { slug: true },
      where: and(
        eq(columnTable.id, action.columnId),
        eq(columnTable.projectId, task.projectId),
      ),
    });
    if (!column) throw new AutomationStepError("Column not found");
    if (task.columnId === action.columnId)
      return { status: "skipped", reason: "Already in that column" };

    await updateTaskStatus({
      id: task.id,
      status: column.slug,
      currentUserId: actingUserId,
    });
    return SUCCEEDED;
  },
};
