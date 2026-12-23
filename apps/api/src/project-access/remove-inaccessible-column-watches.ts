import { and, eq, inArray, not } from "drizzle-orm";
import {
  columnTable,
  columnWatchTable,
  projectTable,
  workspaceUserTable,
} from "../database/schema";
import type { DbOrTx } from "./db-or-tx";
import { filterUsersWithProjectAccess } from "./filter-users-with-project-access";
import { projectAccessCondition } from "./project-access-condition";

const columnsOfWorkspace = (database: DbOrTx, workspaceId: string) =>
  database
    .select({ id: columnTable.id })
    .from(columnTable)
    .innerJoin(projectTable, eq(columnTable.projectId, projectTable.id))
    .where(eq(projectTable.workspaceId, workspaceId));

/** Drops the user's list watches in projects they can no longer open. */
export async function removeInaccessibleColumnWatches(
  database: DbOrTx,
  change: { workspaceId: string; userId: string },
): Promise<void> {
  await database.delete(columnWatchTable).where(
    and(
      eq(columnWatchTable.userId, change.userId),
      inArray(
        columnWatchTable.columnId,
        database
          .select({ id: columnTable.id })
          .from(columnTable)
          .innerJoin(projectTable, eq(columnTable.projectId, projectTable.id))
          .where(
            and(
              eq(projectTable.workspaceId, change.workspaceId),
              not(projectAccessCondition(change.userId, projectTable.id)),
            ),
          ),
      ),
    ),
  );
}

/** Drops all of the user's list watches in a workspace they left. */
export async function removeWorkspaceColumnWatches(
  database: DbOrTx,
  change: { workspaceId: string; userId: string },
): Promise<void> {
  await database
    .delete(columnWatchTable)
    .where(
      and(
        eq(columnWatchTable.userId, change.userId),
        inArray(
          columnWatchTable.columnId,
          columnsOfWorkspace(database, change.workspaceId),
        ),
      ),
    );
}

/**
 * After a project lands in `workspaceId`, drops watchers who are not in that
 * workspace or cannot open the project.
 */
export async function removeColumnWatchesWithoutAccess(
  database: DbOrTx,
  target: { projectId: string; workspaceId: string },
): Promise<void> {
  const columns = database
    .select({ id: columnTable.id })
    .from(columnTable)
    .where(eq(columnTable.projectId, target.projectId));
  const rows = await database
    .selectDistinct({ userId: columnWatchTable.userId })
    .from(columnWatchTable)
    .where(inArray(columnWatchTable.columnId, columns));
  if (rows.length === 0) return;

  const watcherIds = rows.map((row) => row.userId);
  const inWorkspace = await database
    .select({ userId: workspaceUserTable.userId })
    .from(workspaceUserTable)
    .where(
      and(
        eq(workspaceUserTable.workspaceId, target.workspaceId),
        inArray(workspaceUserTable.userId, watcherIds),
      ),
    );
  const allowed = await filterUsersWithProjectAccess(
    inWorkspace.map((row) => row.userId),
    target.projectId,
    database,
  );
  const denied = watcherIds.filter((userId) => !allowed.has(userId));
  if (denied.length === 0) return;

  await database
    .delete(columnWatchTable)
    .where(
      and(
        inArray(columnWatchTable.columnId, columns),
        inArray(columnWatchTable.userId, denied),
      ),
    );
}
