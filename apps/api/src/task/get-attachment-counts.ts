import { and, inArray, notInArray, sql } from "drizzle-orm";
import { assetTable } from "../database/schema";
import type { TaskReadDatabase } from "./bounded-read";

/** Count finalized attachments (description and comments) for each task on the page. */
export async function getAttachmentCounts(
  db: TaskReadDatabase,
  taskIds: string[],
) {
  if (taskIds.length === 0) {
    return new Map<string, number>();
  }

  const rows = await db
    .select({
      taskId: assetTable.taskId,
      count: sql<number>`count(*)`.mapWith(Number),
    })
    .from(assetTable)
    .where(
      and(
        inArray(assetTable.taskId, taskIds),
        notInArray(assetTable.surface, ["draft", "draft-pending"]),
      ),
    )
    .groupBy(assetTable.taskId);

  return new Map(
    rows.flatMap(({ taskId, count }) => (taskId ? [[taskId, count]] : [])),
  );
}
