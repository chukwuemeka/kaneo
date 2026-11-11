import { and, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { ApiError } from "../../errors/api-error";
import db from "../../database";
import { columnTable, labelTable, taskTable } from "../../database/schema";
import { MAX_BOARD_RUN_TASKS } from "../run";

export type BoardFilter = {
  columnId?: string;
  labelId?: string;
  assigneeId?: string;
};

export type RunTarget = {
  taskId?: string;
  taskIds?: string[];
  filter?: BoardFilter;
};

export const BOARD_RUN_TOO_MANY_TASKS = "BOARD_RUN_TOO_MANY_TASKS";

const tooMany = () =>
  new ApiError(400, {
    code: BOARD_RUN_TOO_MANY_TASKS,
    message: `Board runs are limited to ${MAX_BOARD_RUN_TASKS} tasks; narrow the filter`,
  });

/** The card a card button runs on; it must belong to the button's project. */
export async function resolveCardTask(
  projectId: string,
  target: RunTarget,
): Promise<string> {
  if (!target.taskId || target.taskIds || target.filter)
    throw new HTTPException(400, {
      message: "Card buttons take a taskId and nothing else",
    });
  const [task] = await db
    .select({ id: taskTable.id })
    .from(taskTable)
    .where(
      and(eq(taskTable.id, target.taskId), eq(taskTable.projectId, projectId)),
    )
    .limit(1);
  if (!task)
    throw new HTTPException(400, {
      message: "The task is not in this automation's project",
    });
  return task.id;
}

/**
 * The tasks a board button runs on: explicit `taskIds`, the board's active
 * filter, or every task on the board. IDs from another project are rejected,
 * and more than the synchronous cap is a 400 rather than a partial run.
 */
export async function resolveBoardTasks(
  projectId: string,
  workspaceId: string,
  target: RunTarget,
): Promise<string[]> {
  if (target.taskId)
    throw new HTTPException(400, {
      message: "Board buttons take taskIds or a filter, not a taskId",
    });
  if (target.taskIds && target.filter)
    throw new HTTPException(400, {
      message: "Pass either taskIds or a filter, not both",
    });

  if (target.taskIds) {
    const ids = [...new Set(target.taskIds)];
    if (ids.length > MAX_BOARD_RUN_TASKS) throw tooMany();
    if (ids.length === 0) return [];
    const found = await db
      .select({ id: taskTable.id })
      .from(taskTable)
      .where(
        and(inArray(taskTable.id, ids), eq(taskTable.projectId, projectId)),
      );
    if (found.length !== ids.length)
      throw new HTTPException(400, {
        message: "Some tasks are not in this automation's project",
      });
    return ids;
  }

  const filter = target.filter ?? {};
  if (filter.columnId) {
    const column = await db.query.columnTable.findFirst({
      columns: { id: true },
      where: and(
        eq(columnTable.id, filter.columnId),
        eq(columnTable.projectId, projectId),
      ),
    });
    if (!column)
      throw new HTTPException(400, {
        message: "The column is not in this automation's project",
      });
  }
  let labelName: string | undefined;
  if (filter.labelId) {
    const label = await db.query.labelTable.findFirst({
      columns: { name: true },
      where: and(
        eq(labelTable.id, filter.labelId),
        eq(labelTable.workspaceId, workspaceId),
        isNull(labelTable.taskId),
      ),
    });
    if (!label)
      throw new HTTPException(400, {
        message: "The label is not in this workspace",
      });
    labelName = label.name;
  }

  // Tasks hold same-named copies of workspace labels.
  const labelled = labelName
    ? db
        .select({ taskId: labelTable.taskId })
        .from(labelTable)
        .where(
          and(
            eq(labelTable.name, labelName),
            eq(labelTable.workspaceId, workspaceId),
            isNotNull(labelTable.taskId),
          ),
        )
    : undefined;

  const rows = await db
    .select({ id: taskTable.id })
    .from(taskTable)
    .where(
      and(
        eq(taskTable.projectId, projectId),
        filter.columnId
          ? eq(taskTable.columnId, filter.columnId)
          : isNotNull(taskTable.columnId),
        filter.assigneeId ? eq(taskTable.userId, filter.assigneeId) : undefined,
        labelled ? inArray(taskTable.id, labelled) : undefined,
      ),
    )
    .limit(MAX_BOARD_RUN_TASKS + 1);
  if (rows.length > MAX_BOARD_RUN_TASKS) throw tooMany();
  return rows.map((row) => row.id);
}
