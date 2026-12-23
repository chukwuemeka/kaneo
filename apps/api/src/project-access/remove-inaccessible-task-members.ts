import { and, eq, inArray, not } from "drizzle-orm";
import { schema } from "../database";
import type { DbOrTx } from "./db-or-tx";
import { filterUsersWithProjectAccess } from "./filter-users-with-project-access";
import { projectAccessCondition } from "./project-access-condition";

const { taskMemberTable, taskTable, projectTable, workspaceUserTable } = schema;

/**
 * Drops the user's card memberships in the workspace's projects they can no
 * longer open, the same rule `unassignInaccessibleTasks` applies to assignees.
 * Returns the affected project ids.
 */
export async function removeInaccessibleTaskMembers(
  database: DbOrTx,
  change: { workspaceId: string; userId: string },
): Promise<string[]> {
  const removed = await database
    .delete(taskMemberTable)
    .where(
      and(
        eq(taskMemberTable.userId, change.userId),
        inArray(
          taskMemberTable.taskId,
          database
            .select({ id: taskTable.id })
            .from(taskTable)
            .where(
              inArray(
                taskTable.projectId,
                database
                  .select({ id: projectTable.id })
                  .from(projectTable)
                  .where(
                    and(
                      eq(projectTable.workspaceId, change.workspaceId),
                      not(
                        projectAccessCondition(change.userId, projectTable.id),
                      ),
                    ),
                  ),
              ),
            ),
        ),
      ),
    )
    .returning({ taskId: taskMemberTable.taskId });
  return projectIdsOfTasks(
    database,
    removed.map((row) => row.taskId),
  );
}

/** Drops all of the user's card memberships in a workspace they left. */
export async function removeWorkspaceTaskMembers(
  database: DbOrTx,
  change: { workspaceId: string; userId: string },
): Promise<string[]> {
  const removed = await database
    .delete(taskMemberTable)
    .where(
      and(
        eq(taskMemberTable.userId, change.userId),
        inArray(
          taskMemberTable.taskId,
          database
            .select({ id: taskTable.id })
            .from(taskTable)
            .innerJoin(projectTable, eq(taskTable.projectId, projectTable.id))
            .where(eq(projectTable.workspaceId, change.workspaceId)),
        ),
      ),
    )
    .returning({ taskId: taskMemberTable.taskId });
  return projectIdsOfTasks(
    database,
    removed.map((row) => row.taskId),
  );
}

/**
 * After a task or project lands in `projectId`, drops members who are not in
 * that project's workspace or cannot open it. Limit to one task with `taskId`.
 */
export async function removeTaskMembersWithoutAccess(
  database: DbOrTx,
  target: { projectId: string; workspaceId: string; taskId?: string },
): Promise<void> {
  const tasks = target.taskId
    ? eq(taskMemberTable.taskId, target.taskId)
    : inArray(
        taskMemberTable.taskId,
        database
          .select({ id: taskTable.id })
          .from(taskTable)
          .where(eq(taskTable.projectId, target.projectId)),
      );
  const rows = await database
    .selectDistinct({ userId: taskMemberTable.userId })
    .from(taskMemberTable)
    .where(tasks);
  if (rows.length === 0) return;

  const memberIds = rows.map((row) => row.userId);
  const inWorkspace = await database
    .select({ userId: workspaceUserTable.userId })
    .from(workspaceUserTable)
    .where(
      and(
        eq(workspaceUserTable.workspaceId, target.workspaceId),
        inArray(workspaceUserTable.userId, memberIds),
      ),
    );
  const allowed = await filterUsersWithProjectAccess(
    inWorkspace.map((row) => row.userId),
    target.projectId,
    database,
  );
  const denied = memberIds.filter((userId) => !allowed.has(userId));
  if (denied.length === 0) return;

  await database
    .delete(taskMemberTable)
    .where(and(tasks, inArray(taskMemberTable.userId, denied)));
}

async function projectIdsOfTasks(database: DbOrTx, taskIds: string[]) {
  if (taskIds.length === 0) return [];
  const rows = await database
    .selectDistinct({ projectId: taskTable.projectId })
    .from(taskTable)
    .where(inArray(taskTable.id, taskIds));
  return rows.map((row) => row.projectId);
}
