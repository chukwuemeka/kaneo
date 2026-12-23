import { asc, eq, inArray } from "drizzle-orm";
import { taskMemberTable, userTable } from "../database/schema";
import type db from "../database";

type ReadDatabase = Pick<typeof db, "select">;

/** Member user ids for each task on the page, oldest member first. */
export async function getTaskMemberIds(db: ReadDatabase, taskIds: string[]) {
  const memberIds = new Map<string, string[]>();
  if (taskIds.length === 0) return memberIds;

  const rows = await db
    .select({ taskId: taskMemberTable.taskId, userId: taskMemberTable.userId })
    .from(taskMemberTable)
    .where(inArray(taskMemberTable.taskId, taskIds))
    .orderBy(asc(taskMemberTable.createdAt), asc(taskMemberTable.userId));

  for (const { taskId, userId } of rows) {
    const ids = memberIds.get(taskId);
    if (ids) ids.push(userId);
    else memberIds.set(taskId, [userId]);
  }
  return memberIds;
}

/** A task's members with the fields needed to draw an avatar. */
export async function getTaskMembers(db: ReadDatabase, taskId: string) {
  return db
    .select({ id: userTable.id, name: userTable.name, image: userTable.image })
    .from(taskMemberTable)
    .innerJoin(userTable, eq(taskMemberTable.userId, userTable.id))
    .where(eq(taskMemberTable.taskId, taskId))
    .orderBy(asc(taskMemberTable.createdAt), asc(taskMemberTable.userId));
}
