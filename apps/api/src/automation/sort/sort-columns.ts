import { and, asc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import db from "../../database";
import {
  customFieldValueTable,
  projectTable,
  taskTable,
} from "../../database/schema";
import { publishEvent } from "../../events";
import {
  changedPositions,
  type SortBy,
  type SortDirection,
  sortTasks,
} from "./sort-order";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type SortColumnsInput = {
  projectId: string;
  // Omit to sort every column of the project.
  columnId?: string;
  by: SortBy;
  direction: SortDirection;
  fieldId?: string;
};

export type Reordered = { id: string; position: number; status: string };

/**
 * Rewrites `task.position` per column in sorted order, inside `tx`. Locks the
 * project row like other position writers, then only writes tasks that move.
 */
export async function sortColumnsInTransaction(
  tx: Transaction,
  input: SortColumnsInput,
): Promise<Reordered[]> {
  await tx
    .select({ id: projectTable.id })
    .from(projectTable)
    .where(eq(projectTable.id, input.projectId))
    .for("update");

  const tasks = await tx
    .select({
      id: taskTable.id,
      columnId: taskTable.columnId,
      title: taskTable.title,
      status: taskTable.status,
      position: taskTable.position,
      priority: taskTable.priority,
      dueDate: taskTable.dueDate,
      createdAt: taskTable.createdAt,
    })
    .from(taskTable)
    .where(
      and(
        eq(taskTable.projectId, input.projectId),
        input.columnId
          ? eq(taskTable.columnId, input.columnId)
          : isNotNull(taskTable.columnId),
      ),
    )
    .orderBy(asc(taskTable.id))
    .for("update");
  if (tasks.length === 0) return [];

  const fieldValues = new Map<string, string | null>();
  if (input.by === "custom_field" && input.fieldId) {
    const values = await tx
      .select({
        taskId: customFieldValueTable.taskId,
        value: customFieldValueTable.value,
      })
      .from(customFieldValueTable)
      .where(
        and(
          eq(customFieldValueTable.fieldId, input.fieldId),
          inArray(
            customFieldValueTable.taskId,
            tasks.map((task) => task.id),
          ),
        ),
      );
    for (const row of values) fieldValues.set(row.taskId, row.value);
  }

  const byColumn = new Map<string, typeof tasks>();
  for (const task of tasks) {
    const key = task.columnId ?? "";
    byColumn.set(key, [...(byColumn.get(key) ?? []), task]);
  }

  const status = new Map(tasks.map((task) => [task.id, task.status]));
  const changes = [...byColumn.values()].flatMap((column) =>
    changedPositions(
      sortTasks(
        column.map((task) => ({
          ...task,
          fieldValue: fieldValues.get(task.id) ?? null,
        })),
        input.by,
        input.direction,
      ),
    ),
  );
  if (changes.length === 0) return [];

  // One JSON parameter keeps large boards below PostgreSQL's bind limit.
  await tx
    .update(taskTable)
    .set({ position: sql`changes.position` })
    .from(
      sql`jsonb_to_recordset(${JSON.stringify(changes)}::jsonb) as changes(id text, position integer)`,
    )
    .where(
      and(
        eq(taskTable.projectId, input.projectId),
        sql`${taskTable.id} = changes.id`,
      ),
    );
  return changes.map((change) => ({
    ...change,
    status: status.get(change.id) ?? "",
  }));
}

export async function publishReordered(
  projectId: string,
  userId: string,
  tasks: Reordered[],
): Promise<void> {
  if (tasks.length === 0) return;
  await publishEvent("tasks.reordered", { projectId, userId, tasks });
}

/** Sorts in its own transaction and publishes one `tasks.reordered`. */
export async function sortColumns(
  input: SortColumnsInput,
  userId: string,
): Promise<Reordered[]> {
  const reordered = await db.transaction((tx) =>
    sortColumnsInTransaction(tx, input),
  );
  await publishReordered(input.projectId, userId, reordered);
  return reordered;
}
