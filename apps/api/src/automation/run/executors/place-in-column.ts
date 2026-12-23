import { and, eq, ne, sql } from "drizzle-orm";
import db from "../../../database";
import { projectTable, taskTable } from "../../../database/schema";
import { publishEvent } from "../../../events";
import { nextTaskPosition } from "../../../task/controllers/next-task-position";
import type { AutomationAction } from "../../definition/actions";
import { planPlacement } from "../../sort/place-position";
import { type ActionExecutor, SUCCEEDED } from "../types";

type Action = Extract<AutomationAction, { type: "place_in_column" }>;

export const placeInColumn: ActionExecutor<Action> = {
  permissions: () => ({ task: ["update"] }),
  async execute(action, { task, actingUserId }) {
    const changed = await db.transaction(async (tx) => {
      // Same project lock the other position writers take.
      await tx
        .select({ id: projectTable.id })
        .from(projectTable)
        .where(eq(projectTable.id, task.projectId))
        .for("update");
      const [current] = await tx
        .select({
          position: taskTable.position,
          status: taskTable.status,
          columnId: taskTable.columnId,
        })
        .from(taskTable)
        .where(eq(taskTable.id, task.id));
      if (!current) return [];

      const scope = and(
        eq(taskTable.projectId, task.projectId),
        current.columnId
          ? eq(taskTable.columnId, current.columnId)
          : eq(taskTable.status, current.status),
      );
      const others = await tx
        .select({ id: taskTable.id, position: taskTable.position })
        .from(taskTable)
        .where(and(scope, ne(taskTable.id, task.id)));
      const plan = planPlacement(
        current.position,
        others.map((other) => other.position),
        action.placement,
      );
      if (plan.kind === "unchanged") return [];

      let position: number;
      if (plan.kind === "set" && action.placement === "bottom") {
        position = await nextTaskPosition(
          tx,
          task.projectId,
          current.status,
          current.columnId,
        );
      } else if (plan.kind === "set") {
        position = plan.position;
      } else {
        await tx
          .update(taskTable)
          .set({ position: sql`coalesce(${taskTable.position}, 0) + 1` })
          .where(and(scope, ne(taskTable.id, task.id)));
        position = 0;
      }
      await tx
        .update(taskTable)
        .set({ position })
        .where(eq(taskTable.id, task.id));

      return [
        { id: task.id, position, status: current.status },
        ...(plan.kind === "shift-others"
          ? others.map((other) => ({
              id: other.id,
              position: (other.position ?? 0) + 1,
              status: current.status,
            }))
          : []),
      ];
    });
    if (changed.length === 0)
      return { status: "skipped", reason: "Already in that place" };

    await publishEvent("tasks.reordered", {
      projectId: task.projectId,
      userId: actingUserId,
      tasks: changed,
    });
    return SUCCEEDED;
  },
};
