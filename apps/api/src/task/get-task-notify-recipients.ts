import { eq } from "drizzle-orm";
import db from "../database";
import {
  columnWatchTable,
  taskMemberTable,
  taskTable,
} from "../database/schema";

/**
 * People who hear about a task: its assignee, its card members and the
 * watchers of the list it is in, deduped. Callers keep their own exclusions
 * (the actor, people already notified); preferences and project access are
 * applied when the notification is created. Pass `assigneeId` and `columnId`
 * when the caller already holds them, and `watchers: false` when the list's
 * watchers get a dedicated notification instead.
 */
export async function getTaskNotifyRecipients(
  taskId: string,
  options: {
    assigneeId?: string | null;
    columnId?: string | null;
    watchers?: boolean;
  } = {},
  database: Pick<typeof db, "select"> = db,
): Promise<string[]> {
  const wantsWatchers = options.watchers !== false;
  let { assigneeId, columnId } = options;
  if (assigneeId === undefined || (wantsWatchers && columnId === undefined)) {
    const [task] = await database
      .select({ userId: taskTable.userId, columnId: taskTable.columnId })
      .from(taskTable)
      .where(eq(taskTable.id, taskId))
      .limit(1);
    assigneeId = assigneeId === undefined ? task?.userId : assigneeId;
    columnId = columnId === undefined ? task?.columnId : columnId;
  }
  const members = await database
    .select({ userId: taskMemberTable.userId })
    .from(taskMemberTable)
    .where(eq(taskMemberTable.taskId, taskId));
  const watchers =
    wantsWatchers && columnId
      ? await database
          .select({ userId: columnWatchTable.userId })
          .from(columnWatchTable)
          .where(eq(columnWatchTable.columnId, columnId))
      : [];
  return [
    ...new Set([
      ...(assigneeId ? [assigneeId] : []),
      ...members.map((member) => member.userId),
      ...watchers.map((watcher) => watcher.userId),
    ]),
  ];
}
