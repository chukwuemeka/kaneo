import { and, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { taskChecklistItemTable } from "../../database/schema";
import findChecklist from "./find-checklist";
import publishChecklistUpdate from "./publish-checklist-update";

export default async function deleteChecklistItem({
  taskId,
  checklistId,
  itemId,
  userId,
}: {
  taskId: string;
  checklistId: string;
  itemId: string;
  userId: string;
}) {
  await findChecklist(taskId, checklistId);
  const [deleted] = await db
    .delete(taskChecklistItemTable)
    .where(
      and(
        eq(taskChecklistItemTable.id, itemId),
        eq(taskChecklistItemTable.checklistId, checklistId),
      ),
    )
    .returning({ id: taskChecklistItemTable.id });
  if (!deleted) {
    throw new HTTPException(404, { message: "Checklist item not found" });
  }
  return publishChecklistUpdate(taskId, userId);
}
