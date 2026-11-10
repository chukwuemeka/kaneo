import { count, eq, max } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { taskChecklistTable } from "../../database/schema";
import { MAX_CHECKLISTS_PER_TASK } from "../schema";
import publishChecklistUpdate from "./publish-checklist-update";

export default async function createChecklist({
  taskId,
  title,
  userId,
}: {
  taskId: string;
  title: string;
  userId: string;
}) {
  const [stats] = await db
    .select({
      total: count(),
      lastPosition: max(taskChecklistTable.position),
    })
    .from(taskChecklistTable)
    .where(eq(taskChecklistTable.taskId, taskId));

  if ((stats?.total ?? 0) >= MAX_CHECKLISTS_PER_TASK) {
    throw new HTTPException(400, {
      message: `A task can have at most ${MAX_CHECKLISTS_PER_TASK} checklists`,
    });
  }

  await db.insert(taskChecklistTable).values({
    taskId,
    title,
    position: (stats?.lastPosition ?? -1) + 1,
  });
  return publishChecklistUpdate(taskId, userId);
}
