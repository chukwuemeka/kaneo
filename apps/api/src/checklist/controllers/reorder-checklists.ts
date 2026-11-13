import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { taskChecklistTable } from "../../database/schema";
import publishChecklistUpdate from "./publish-checklist-update";
import { isSameIdSet } from "./same-ids";

export default async function reorderChecklists({
  taskId,
  checklistIds,
  userId,
}: {
  taskId: string;
  checklistIds: string[];
  userId: string;
}) {
  await db.transaction(async (tx) => {
    const current = await tx
      .select({ id: taskChecklistTable.id })
      .from(taskChecklistTable)
      .where(eq(taskChecklistTable.taskId, taskId))
      .for("update");
    if (
      !isSameIdSet(
        current.map((row) => row.id),
        checklistIds,
      )
    ) {
      throw new HTTPException(400, {
        message: "checklistIds must list every checklist on the task once",
      });
    }
    for (const [position, id] of checklistIds.entries()) {
      await tx
        .update(taskChecklistTable)
        .set({ position })
        .where(eq(taskChecklistTable.id, id));
    }
  });
  return publishChecklistUpdate(taskId, userId);
}
