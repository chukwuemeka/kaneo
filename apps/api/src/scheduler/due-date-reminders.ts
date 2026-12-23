import { and, eq, isNotNull, isNull, ne, or, sql } from "drizzle-orm";
import db from "../database";
import {
  columnTable,
  columnWatchTable,
  projectTable,
  taskMemberTable,
  taskReminderSentTable,
  taskTable,
  userNotificationPreferenceTable,
  workspaceUserTable,
} from "../database/schema";
import {
  persistNotification,
  dispatchNotification,
} from "../notification/controllers/create-notification";
import { workspaceIsActive } from "../workspace/archive/active-workspace-sql";
import { reminderDueCondition } from "./reminder-due-condition";
import { isReminderDue, remainingLeadMinutes } from "./reminder-timing";

type ReminderType = "configured_before" | "overdue";

const reminders = [
  { type: "configured_before", notificationType: "due_date_reminder" },
  { type: "overdue", notificationType: "task_overdue" },
] as const;

// Card members get the same reminders as the assignee. A member's "already
// sent" row is keyed `<type>:member:<userId>`, so each person is reminded once
// without a schema change; the assignee keeps the plain key. Watchers of the
// card's list work the same way with a `:watcher:` key, and are only reminded
// here when they are neither the assignee nor a member.
async function getTasksNeedingReminder(
  now: Date,
  reminderType: ReminderType,
  recipient: "assignee" | "member" | "watcher",
) {
  const isMember = recipient === "member";
  const isWatcher = recipient === "watcher";
  const recipientId = isMember
    ? taskMemberTable.userId
    : isWatcher
      ? columnWatchTable.userId
      : taskTable.userId;
  const sentType = isMember
    ? sql<string>`${reminderType} || ':member:' || ${taskMemberTable.userId}`
    : isWatcher
      ? sql<string>`${reminderType} || ':watcher:' || ${columnWatchTable.userId}`
      : sql<string>`${reminderType}`;
  const results = await db
    .select({
      id: taskTable.id,
      title: taskTable.title,
      recipientId,
      sentType,
      dueDate: taskTable.dueDate,
      projectId: taskTable.projectId,
      leadTimeMinutes:
        userNotificationPreferenceTable.dueDateReminderLeadTimeMinutes,
    })
    .from(taskTable)
    .leftJoin(
      taskMemberTable,
      isMember ? eq(taskMemberTable.taskId, taskTable.id) : sql`false`,
    )
    .leftJoin(
      columnWatchTable,
      isWatcher
        ? eq(columnWatchTable.columnId, taskTable.columnId)
        : sql`false`,
    )
    .innerJoin(projectTable, eq(projectTable.id, taskTable.projectId))
    .innerJoin(
      workspaceUserTable,
      and(
        eq(workspaceUserTable.workspaceId, projectTable.workspaceId),
        eq(workspaceUserTable.userId, recipientId),
      ),
    )
    .leftJoin(columnTable, eq(taskTable.columnId, columnTable.id))
    .leftJoin(
      userNotificationPreferenceTable,
      eq(userNotificationPreferenceTable.userId, recipientId),
    )
    .leftJoin(
      taskReminderSentTable,
      and(
        eq(taskReminderSentTable.taskId, taskTable.id),
        eq(taskReminderSentTable.reminderType, sentType),
      ),
    )
    .where(
      and(
        isNotNull(recipientId),
        // A member who is also the assignee is reminded once, as the assignee.
        isMember
          ? ne(taskMemberTable.userId, sql`coalesce(${taskTable.userId}, '')`)
          : undefined,
        isWatcher
          ? and(
              ne(
                columnWatchTable.userId,
                sql`coalesce(${taskTable.userId}, '')`,
              ),
              sql`not exists (select 1 from ${taskMemberTable} where ${taskMemberTable.taskId} = ${taskTable.id} and ${taskMemberTable.userId} = ${columnWatchTable.userId})`,
            )
          : undefined,
        isNotNull(taskTable.dueDate),
        reminderDueCondition(
          now,
          reminderType === "configured_before"
            ? sql`COALESCE(${userNotificationPreferenceTable.dueDateReminderLeadTimeMinutes}, 1440)`
            : 0,
        ),
        isNull(taskReminderSentTable.id),
        or(
          isNull(userNotificationPreferenceTable.id),
          eq(userNotificationPreferenceTable.dueDateReminderEnabled, true),
        ),
        // Exclude tasks in final columns (completed); include tasks with no column
        or(isNull(columnTable.isFinal), eq(columnTable.isFinal, false)),
        // Archived tasks keep their due date but should not notify anyone
        ne(taskTable.status, "archived"),
        workspaceIsActive(projectTable.workspaceId),
      ),
    );

  return results;
}

async function processReminder(
  task: {
    id: string;
    title: string;
    recipientId: string | null;
    sentType: string;
    dueDate: Date | null;
    projectId: string;
    leadTimeMinutes: number | null;
  },
  reminderType: ReminderType,
  notificationType: "due_date_reminder" | "task_overdue",
) {
  if (!task.recipientId || !task.dueDate) return;
  const now = new Date();
  const leadTimeMinutes =
    reminderType === "overdue" ? 0 : (task.leadTimeMinutes ?? 1440);
  if (!isReminderDue({ dueDate: task.dueDate, leadTimeMinutes, now })) return;
  const remaining = remainingLeadMinutes(task.dueDate, now);

  const notification = await db.transaction(async (tx) => {
    const [claimed] = await tx
      .insert(taskReminderSentTable)
      .values({
        taskId: task.id,
        reminderType: task.sentType,
      })
      .onConflictDoNothing({
        target: [
          taskReminderSentTable.taskId,
          taskReminderSentTable.reminderType,
        ],
      })
      .returning();
    if (!claimed) return null;

    const created = await persistNotification(
      {
        userId: task.recipientId!,
        type: notificationType,
        eventData: {
          taskTitle: task.title,
          reminderType,
          leadTimeMinutes: reminderType === "overdue" ? 0 : remaining,
          dueDate: task.dueDate?.toISOString() ?? null,
        },
        resourceId: task.id,
        resourceType: "task",
      },
      tx,
    );
    if (!created)
      await tx
        .delete(taskReminderSentTable)
        .where(eq(taskReminderSentTable.id, claimed.id));
    return created;
  });
  if (notification) await dispatchNotification(notification);
}

export async function checkDueDateReminders(): Promise<{ degraded: boolean }> {
  const now = new Date();
  let degraded = false;

  for (const reminder of reminders) {
    try {
      const tasks = (
        await Promise.all(
          (["assignee", "member", "watcher"] as const).map((recipient) =>
            getTasksNeedingReminder(now, reminder.type, recipient),
          ),
        )
      ).flat();

      for (const task of tasks) {
        try {
          await processReminder(task, reminder.type, reminder.notificationType);
        } catch (error) {
          degraded = true;
          console.error("Failed to process due date reminder", {
            taskId: task.id,
            reminderType: reminder.type,
            error,
          });
        }
      }
    } catch (error) {
      degraded = true;
      console.error("Failed to query tasks for due date reminders", {
        reminderType: reminder.type,
        error,
      });
    }
  }

  return { degraded };
}
