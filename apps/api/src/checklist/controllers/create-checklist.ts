import { count, eq, max } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { taskChecklistTable, taskTable } from "../../database/schema";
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
  // Lock the parent row so concurrent creates count one at a time and
  // cannot exceed the cap.
  await db.transaction(async (tx) => {
    await tx
      .select({ id: taskTable.id })
      .from(taskTable)
      .where(eq(taskTable.id, taskId))
      .for("no key update");
    const [stats] = await tx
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

    await tx.insert(taskChecklistTable).values({
      taskId,
      title,
      position: (stats?.lastPosition ?? -1) + 1,
    });
  });
  return publishChecklistUpdate(taskId, userId);
}
