import { and, eq, inArray, isNull } from "drizzle-orm";
import db from "../../database";
import {
  columnTable,
  customFieldValueTable,
  labelTable,
} from "../../database/schema";
import type { ConditionTask } from "../condition-subject";
import type { TaskRow } from "./types";

/** Reads the facts conditions need for one task. */
export async function loadConditionTask(
  task: TaskRow,
  workspaceId: string,
): Promise<ConditionTask> {
  const column = task.columnId
    ? await db.query.columnTable.findFirst({
        columns: { isFinal: true },
        where: eq(columnTable.id, task.columnId),
      })
    : undefined;

  // Conditions name workspace labels; the task holds same-named copies.
  const copies = await db
    .select({ id: labelTable.id, name: labelTable.name })
    .from(labelTable)
    .where(eq(labelTable.taskId, task.id));
  const names = copies.map((label) => label.name);
  const workspaceLabels = names.length
    ? await db
        .select({ id: labelTable.id })
        .from(labelTable)
        .where(
          and(
            eq(labelTable.workspaceId, workspaceId),
            isNull(labelTable.taskId),
            inArray(labelTable.name, names),
          ),
        )
    : [];

  const values = await db
    .select({
      fieldId: customFieldValueTable.fieldId,
      value: customFieldValueTable.value,
    })
    .from(customFieldValueTable)
    .where(eq(customFieldValueTable.taskId, task.id));

  return {
    columnId: task.columnId,
    columnIsFinal: column?.isFinal ?? false,
    labelIds: [...copies, ...workspaceLabels].map((label) => label.id),
    assigneeId: task.userId,
    priority: task.priority,
    dueDate: task.dueDate,
    customFieldValues: Object.fromEntries(
      values.map(({ fieldId, value }) => [fieldId, value]),
    ),
  };
}
