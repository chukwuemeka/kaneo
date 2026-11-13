import { eq } from "drizzle-orm";
import db from "../../database";
import { taskChecklistTable } from "../../database/schema";
import findChecklist from "./find-checklist";
import publishChecklistUpdate from "./publish-checklist-update";

export default async function deleteChecklist({
  taskId,
  checklistId,
  userId,
}: {
  taskId: string;
  checklistId: string;
  userId: string;
}) {
  await findChecklist(taskId, checklistId);
  await db
    .delete(taskChecklistTable)
    .where(eq(taskChecklistTable.id, checklistId));
  return publishChecklistUpdate(taskId, userId);
}
