import { eq } from "drizzle-orm";
import db from "../../database";
import { taskChecklistTable } from "../../database/schema";
import findChecklist from "./find-checklist";
import publishChecklistUpdate from "./publish-checklist-update";

export default async function renameChecklist({
  taskId,
  checklistId,
  title,
  userId,
}: {
  taskId: string;
  checklistId: string;
  title: string;
  userId: string;
}) {
  await findChecklist(taskId, checklistId);
  await db
    .update(taskChecklistTable)
    .set({ title })
    .where(eq(taskChecklistTable.id, checklistId));
  return publishChecklistUpdate(taskId, userId);
}
