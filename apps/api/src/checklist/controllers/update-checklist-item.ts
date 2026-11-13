import { and, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { taskChecklistItemTable } from "../../database/schema";
import findChecklist from "./find-checklist";
import publishChecklistUpdate from "./publish-checklist-update";

export default async function updateChecklistItem({
  taskId,
  checklistId,
  itemId,
  title,
  isCompleted,
  userId,
}: {
  taskId: string;
  checklistId: string;
  itemId: string;
  title?: string;
  isCompleted?: boolean;
  userId: string;
}) {
  await findChecklist(taskId, checklistId);
  const [updated] = await db
    .update(taskChecklistItemTable)
    .set({
      ...(title !== undefined ? { title } : {}),
      ...(isCompleted !== undefined
        ? { isCompleted, completedAt: isCompleted ? new Date() : null }
        : {}),
    })
    .where(
      and(
        eq(taskChecklistItemTable.id, itemId),
        eq(taskChecklistItemTable.checklistId, checklistId),
      ),
    )
    .returning({ id: taskChecklistItemTable.id });
  if (!updated) {
    throw new HTTPException(404, { message: "Checklist item not found" });
  }
  return publishChecklistUpdate(taskId, userId);
}
