import { and, eq, inArray, sql } from "drizzle-orm";
import db from "../../database";
import {
  columnTable,
  projectTable,
  taskTable,
  userTable,
  workspaceUserTable,
} from "../../database/schema";
import { canAccessProject } from "../../project-access/can-access-project";
import type { TemplateLookups } from "./task-variables";
import type { TaskRow } from "./types";

// The reads the runner makes, kept apart so its control flow is testable.

export async function loadWorkspaceId(
  projectId: string,
): Promise<string | null> {
  const project = await db.query.projectTable.findFirst({
    columns: { workspaceId: true },
    where: eq(projectTable.id, projectId),
  });
  return project?.workspaceId ?? null;
}

/** Tasks among `ids` that belong to `projectId`; ids from elsewhere drop out. */
export async function loadProjectTasks(
  ids: readonly string[],
  projectId: string,
): Promise<TaskRow[]> {
  if (ids.length === 0) return [];
  return db
    .select()
    .from(taskTable)
    .where(and(inArray(taskTable.id, ids), eq(taskTable.projectId, projectId)));
}

/** The task when its project is in `workspaceId`; null when gone or elsewhere. */
export async function loadWorkspaceTask(
  id: string,
  workspaceId: string,
): Promise<TaskRow | null> {
  const [row] = await db
    .select({ task: taskTable })
    .from(taskTable)
    .innerJoin(projectTable, eq(projectTable.id, taskTable.projectId))
    .where(
      and(eq(taskTable.id, id), eq(projectTable.workspaceId, workspaceId)),
    );
  return row?.task ?? null;
}

export async function reloadTask(id: string): Promise<TaskRow | undefined> {
  const [task] = await db.select().from(taskTable).where(eq(taskTable.id, id));
  return task;
}

export async function loadUserName(id: string): Promise<string | null> {
  const user = await db.query.userTable.findFirst({
    columns: { name: true },
    where: eq(userTable.id, id),
  });
  return user?.name ?? null;
}

/** Names the task's template placeholders need; null where the task has none. */
export async function loadTemplateLookups(
  task: TaskRow,
): Promise<TemplateLookups> {
  const [row] = await db
    .select({
      projectSlug: projectTable.slug,
      columnName: columnTable.name,
      assigneeName: userTable.name,
    })
    .from(projectTable)
    .leftJoin(
      columnTable,
      task.columnId ? eq(columnTable.id, task.columnId) : sql`false`,
    )
    .leftJoin(
      userTable,
      task.userId ? eq(userTable.id, task.userId) : sql`false`,
    )
    .where(eq(projectTable.id, task.projectId));
  return {
    projectSlug: row?.projectSlug ?? null,
    columnName: row?.columnName ?? null,
    assigneeName: row?.assigneeName ?? null,
  };
}

/** True while the user is a workspace member who can see the project. */
export async function canActInProject(
  userId: string,
  workspaceId: string,
  projectId: string,
): Promise<boolean> {
  const [member] = await db
    .select({ userId: workspaceUserTable.userId })
    .from(workspaceUserTable)
    .where(
      and(
        eq(workspaceUserTable.workspaceId, workspaceId),
        eq(workspaceUserTable.userId, userId),
      ),
    )
    .limit(1);
  return member !== undefined && (await canAccessProject(userId, projectId));
}
