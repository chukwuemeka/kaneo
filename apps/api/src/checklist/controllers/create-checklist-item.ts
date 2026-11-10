import { count, eq, max } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import {
  taskChecklistItemTable,
  taskChecklistTable,
} from "../../database/schema";
import { MAX_ITEMS_PER_CHECKLIST } from "../schema";
import findChecklist from "./find-checklist";
import publishChecklistUpdate from "./publish-checklist-update";

export default async function createChecklistItem({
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
  // Lock the parent row so concurrent creates count one at a time and
  // cannot exceed the cap.
  await db.transaction(async (tx) => {
    await tx
      .select({ id: taskChecklistTable.id })
      .from(taskChecklistTable)
      .where(eq(taskChecklistTable.id, checklistId))
      .for("no key update");
    const [stats] = await tx
      .select({
        total: count(),
        lastPosition: max(taskChecklistItemTable.position),
      })
      .from(taskChecklistItemTable)
      .where(eq(taskChecklistItemTable.checklistId, checklistId));

    if ((stats?.total ?? 0) >= MAX_ITEMS_PER_CHECKLIST) {
      throw new HTTPException(400, {
        message: `A checklist can have at most ${MAX_ITEMS_PER_CHECKLIST} items`,
      });
    }

    await tx.insert(taskChecklistItemTable).values({
      checklistId,
      title,
      position: (stats?.lastPosition ?? -1) + 1,
    });
  });
  return publishChecklistUpdate(taskId, userId);
}
