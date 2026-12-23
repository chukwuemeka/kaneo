import { eq } from "drizzle-orm";
import db from "../database";
import { taskMemberTable, taskTable } from "../database/schema";

/**
 * People who hear about a task: its assignee plus its card members, deduped.
 * Callers keep their own exclusions (the actor, people already notified);
 * preferences and project access are applied when the notification is created.
 * Pass `assigneeId` when the caller already holds the up-to-date assignee.
 */
export async function getTaskNotifyRecipients(
  taskId: string,
  options: { assigneeId?: string | null } = {},
  database: Pick<typeof db, "select"> = db,
): Promise<string[]> {
  const assigneeId =
    options.assigneeId !== undefined
      ? options.assigneeId
      : (
          await database
            .select({ userId: taskTable.userId })
            .from(taskTable)
            .where(eq(taskTable.id, taskId))
            .limit(1)
        )[0]?.userId;
  const members = await database
    .select({ userId: taskMemberTable.userId })
    .from(taskMemberTable)
    .where(eq(taskMemberTable.taskId, taskId));
  return [
    ...new Set([
      ...(assigneeId ? [assigneeId] : []),
      ...members.map((member) => member.userId),
    ]),
  ];
}
