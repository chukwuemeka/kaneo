import { eq, inArray } from "drizzle-orm";
import { withAutomationAttribution } from "../activity/automation-attribution";
import db from "../database";
import {
  columnTable,
  columnWatchTable,
  projectTable,
  taskMemberTable,
  taskTable,
} from "../database/schema";
import { subscribeToEvent } from "../events";
import createNotification from "./controllers/create-notification";

type ListChange = {
  taskId: string;
  title: string;
  actorId?: string | null;
  fromColumnId?: string | null;
  toColumnId?: string | null;
};

export function columnChanged(data: {
  oldColumnId?: string | null;
  newColumnId?: string | null;
}) {
  return (
    data.oldColumnId != null &&
    data.newColumnId != null &&
    data.oldColumnId !== data.newColumnId
  );
}

// Watchers who are the assignee or a member already hear about the card
// through their own notices, and nobody hears about their own action.
async function notifyListWatchers(
  columnId: string,
  type: "list_card_added" | "list_card_removed",
  change: ListChange,
) {
  const watchers = await db
    .select({ userId: columnWatchTable.userId })
    .from(columnWatchTable)
    .where(eq(columnWatchTable.columnId, columnId));
  if (watchers.length === 0) return;

  const [task] = await db
    .select({
      userId: taskTable.userId,
      projectId: taskTable.projectId,
      workspaceId: projectTable.workspaceId,
    })
    .from(taskTable)
    .innerJoin(projectTable, eq(projectTable.id, taskTable.projectId))
    .where(eq(taskTable.id, change.taskId))
    .limit(1);
  if (!task) return;
  const members = await db
    .select({ userId: taskMemberTable.userId })
    .from(taskMemberTable)
    .where(eq(taskMemberTable.taskId, change.taskId));
  const skip = new Set<string>([
    ...(change.actorId ? [change.actorId] : []),
    ...(task.userId ? [task.userId] : []),
    ...members.map((member) => member.userId),
  ]);

  const names = await db
    .select({ id: columnTable.id, name: columnTable.name })
    .from(columnTable)
    .where(inArray(columnTable.id, [columnId]));
  const listName = names[0]?.name ?? "";

  for (const { userId } of watchers) {
    if (skip.has(userId)) continue;
    await createNotification({
      userId,
      type,
      eventData:
        withAutomationAttribution({
          taskTitle: change.title,
          listName,
          projectId: task.projectId,
          workspaceId: task.workspaceId,
        }) ?? {},
      resourceId: change.taskId,
      resourceType: "task",
    });
  }
}

subscribeToEvent<{
  taskId: string;
  title: string;
  columnId?: string | null;
  currentUserId?: string;
}>("task.created", async (data) => {
  if (!data.columnId) return;
  await notifyListWatchers(data.columnId, "list_card_added", {
    taskId: data.taskId,
    title: data.title,
    actorId: data.currentUserId,
  });
});

subscribeToEvent<{
  taskId: string;
  title: string;
  userId?: string;
  fromColumnId?: string | null;
  toColumnId?: string | null;
}>("task.list_changed", async (data) => {
  const change = {
    taskId: data.taskId,
    title: data.title,
    actorId: data.userId,
  };
  if (data.toColumnId)
    await notifyListWatchers(data.toColumnId, "list_card_added", change);
  if (data.fromColumnId)
    await notifyListWatchers(data.fromColumnId, "list_card_removed", change);
});
