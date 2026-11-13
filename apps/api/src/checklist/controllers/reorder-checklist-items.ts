import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { taskChecklistItemTable } from "../../database/schema";
import findChecklist from "./find-checklist";
import publishChecklistUpdate from "./publish-checklist-update";
import { isSameIdSet } from "./same-ids";

export default async function reorderChecklistItems({
  taskId,
  checklistId,
  itemIds,
  userId,
}: {
  taskId: string;
  checklistId: string;
  itemIds: string[];
  userId: string;
}) {
  await findChecklist(taskId, checklistId);
  await db.transaction(async (tx) => {
    const current = await tx
      .select({ id: taskChecklistItemTable.id })
      .from(taskChecklistItemTable)
      .where(eq(taskChecklistItemTable.checklistId, checklistId))
      .for("update");
    if (
      !isSameIdSet(
        current.map((row) => row.id),
        itemIds,
      )
    ) {
      throw new HTTPException(400, {
        message: "itemIds must list every item in the checklist once",
      });
    }
    for (const [position, id] of itemIds.entries()) {
      await tx
        .update(taskChecklistItemTable)
        .set({ position })
        .where(eq(taskChecklistItemTable.id, id));
    }
  });
  return publishChecklistUpdate(taskId, userId);
}
