import { and, eq, inArray, isNull } from "drizzle-orm";
import db from "../../database";
import {
  columnTable,
  customFieldValueTable,
  labelTable,
} from "../../database/schema";
import type { ConditionTask } from "../condition-subject";
import type { TaskRow } from "./types";

/**
 * Reads the facts conditions need for many tasks in four queries, however
 * many tasks a board run covers. Keyed by task id.
 */
export async function loadConditionTasks(
  tasks: readonly TaskRow[],
  workspaceId: string,
): Promise<Map<string, ConditionTask>> {
  if (tasks.length === 0) return new Map();
  const taskIds = tasks.map((task) => task.id);
  const columnIds = [
    ...new Set(tasks.flatMap((task) => (task.columnId ? [task.columnId] : []))),
  ];
  const columns = columnIds.length
    ? await db
        .select({ id: columnTable.id, isFinal: columnTable.isFinal })
        .from(columnTable)
        .where(inArray(columnTable.id, columnIds))
    : [];
  const isFinal = new Map(columns.map((c) => [c.id, c.isFinal]));

  // Conditions name workspace labels; the task holds same-named copies.
  const copies = await db
    .select({
      id: labelTable.id,
      name: labelTable.name,
      taskId: labelTable.taskId,
    })
    .from(labelTable)
    .where(inArray(labelTable.taskId, taskIds));
  const names = [...new Set(copies.map((label) => label.name))];
  const workspaceLabels = names.length
    ? await db
        .select({ id: labelTable.id, name: labelTable.name })
        .from(labelTable)
        .where(
          and(
            eq(labelTable.workspaceId, workspaceId),
            isNull(labelTable.taskId),
            inArray(labelTable.name, names),
          ),
        )
    : [];
  const workspaceIdsByName = new Map<string, string[]>();
  for (const label of workspaceLabels)
    workspaceIdsByName.set(label.name, [
      ...(workspaceIdsByName.get(label.name) ?? []),
      label.id,
    ]);

  const values = await db
    .select({
      taskId: customFieldValueTable.taskId,
      fieldId: customFieldValueTable.fieldId,
      value: customFieldValueTable.value,
    })
    .from(customFieldValueTable)
    .where(inArray(customFieldValueTable.taskId, taskIds));

  return new Map(
    tasks.map((task) => {
      const own = copies.filter((label) => label.taskId === task.id);
      const labelIds = [
        ...own.map((label) => label.id),
        ...new Set(own.flatMap((l) => workspaceIdsByName.get(l.name) ?? [])),
      ];
      const subject: ConditionTask = {
        columnId: task.columnId,
        columnIsFinal: task.columnId
          ? (isFinal.get(task.columnId) ?? false)
          : false,
        labelIds,
        assigneeId: task.userId,
        priority: task.priority,
        dueDate: task.dueDate,
        customFieldValues: Object.fromEntries(
          values
            .filter((v) => v.taskId === task.id)
            .map(({ fieldId, value }) => [fieldId, value]),
        ),
      };
      return [task.id, subject];
    }),
  );
}

/** The facts conditions need for one task. */
export async function loadConditionTask(
  task: TaskRow,
  workspaceId: string,
): Promise<ConditionTask> {
  const subjects = await loadConditionTasks([task], workspaceId);
  return subjects.get(task.id)!;
}
