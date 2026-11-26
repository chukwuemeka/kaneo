import { publishEvent } from "../../events";
import { eq, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import {
  disableAutomationsTargetingColumn,
  disableAutomationsUsingColumn,
} from "../../automation/references/disable-stale-automations";
import { publishAutomationChanged } from "../../automation/publish-automation-changed";
import db from "../../database";
import { columnTable, projectTable, taskTable } from "../../database/schema";

async function deleteColumn(id: string) {
  const existing = await db.transaction(async (tx) => {
    // Lock before checking emptiness so queued deletes see committed inserts.
    const [column] = await tx
      .select()
      .from(columnTable)
      .where(eq(columnTable.id, id))
      .limit(1)
      .for("update");

    if (!column) {
      throw new HTTPException(404, { message: "Column not found" });
    }

    const [taskCount] = await tx
      .select({ count: sql<number>`count(*)` })
      .from(taskTable)
      .where(eq(taskTable.columnId, id));

    if (taskCount && taskCount.count > 0) {
      throw new HTTPException(409, {
        message:
          "Cannot delete column that contains tasks. Move or delete tasks first.",
      });
    }

    await tx.delete(columnTable).where(eq(columnTable.id, id));
    const disabled = await disableAutomationsUsingColumn(
      tx,
      column.projectId,
      id,
    );
    const [project] = await tx
      .select({ workspaceId: projectTable.workspaceId })
      .from(projectTable)
      .where(eq(projectTable.id, column.projectId))
      .limit(1);
    const targeting = project
      ? await disableAutomationsTargetingColumn(tx, project.workspaceId, id)
      : [];
    const affectedProjectIds = new Set(targeting.map((row) => row.projectId));
    if (disabled.length > 0) affectedProjectIds.add(column.projectId);
    return { ...column, affectedProjectIds };
  });

  await publishEvent("project.updated", { projectId: existing.projectId });
  for (const projectId of existing.affectedProjectIds)
    await publishAutomationChanged(projectId);

  const { affectedProjectIds: _, ...column } = existing;
  return column;
}

export default deleteColumn;
