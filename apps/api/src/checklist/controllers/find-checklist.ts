import { and, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { taskChecklistTable } from "../../database/schema";

// Binds the checklist to the task the route authorized, so a checklist id
// from another task or workspace never resolves.
export default async function findChecklist(
  taskId: string,
  checklistId: string,
) {
  const checklist = await db.query.taskChecklistTable.findFirst({
    where: and(
      eq(taskChecklistTable.id, checklistId),
      eq(taskChecklistTable.taskId, taskId),
    ),
    columns: { id: true },
  });
  if (!checklist) {
    throw new HTTPException(404, { message: "Checklist not found" });
  }
  return checklist;
}
