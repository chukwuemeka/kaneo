import { and, eq, isNull } from "drizzle-orm";
import db from "../../../database";
import { labelTable } from "../../../database/schema";
import { AutomationStepError } from "../types";

/**
 * Rules point at a workspace label; tasks carry their own copy with the same
 * name. Only workspace labels qualify, because attaching a task's copy would
 * move it off that task.
 */
export async function findWorkspaceLabel(labelId: string, workspaceId: string) {
  const label = await db.query.labelTable.findFirst({
    columns: { id: true, name: true },
    where: and(
      eq(labelTable.id, labelId),
      eq(labelTable.workspaceId, workspaceId),
      isNull(labelTable.taskId),
    ),
  });
  if (!label) throw new AutomationStepError("Label not found");
  return label;
}

export async function findTaskLabelCopy(taskId: string, name: string) {
  return db.query.labelTable.findFirst({
    columns: { id: true },
    where: and(eq(labelTable.taskId, taskId), eq(labelTable.name, name)),
  });
}
