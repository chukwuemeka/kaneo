import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { taskTable } from "../../database/schema";
import { publishEvent } from "../../events";
import getChecklists from "./get-checklists";

// Every checklist mutation notifies live clients and responds with the
// task's full checklist list, so clients can replace their cache in one step.
export default async function publishChecklistUpdate(
  taskId: string,
  userId: string,
) {
  const task = await db.query.taskTable.findFirst({
    where: eq(taskTable.id, taskId),
    columns: { projectId: true, title: true, status: true },
  });
  if (!task) throw new HTTPException(404, { message: "Task not found" });

  await publishEvent("task.checklist_updated", { taskId, ...task, userId });
  return getChecklists(taskId);
}
