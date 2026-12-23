import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import "../../apps/api/src/notification";
import createComment from "../../apps/api/src/activity/controllers/create-comment";
import db, { schema } from "../../apps/api/src/database";
import { checkDueDateReminders } from "../../apps/api/src/scheduler/due-date-reminders";
import { DUE_DATE_DURATION_MS } from "../../apps/api/src/scheduler/reminder-timing";
import updateTaskStatus from "../../apps/api/src/task/controllers/update-task-status";
import { resetTestDatabase } from "./helpers/database";
import { createProjectFixture } from "./helpers/fixtures";
import { createWorkspaceMember } from "./helpers/fixtures";
import { addWorkspaceMember } from "./helpers/project-access/add-workspace-member";

vi.mock("../../apps/api/src/events", async (original) => {
  const events = await original<typeof import("../../apps/api/src/events")>();
  return {
    ...events,
    // Assertions must wait for the notification subscriber to finish.
    publishEvent: (...args: Parameters<typeof events.publishEvent>) =>
      events.publishEvent(args[0], args[1], { waitForHandlers: true }),
  };
});

beforeEach(resetTestDatabase);

async function fixture() {
  const owner = await createWorkspaceMember({ role: "owner" });
  const workspaceId = owner.workspace.id;
  const assignee = await addWorkspaceMember(workspaceId);
  const memberOne = await addWorkspaceMember(workspaceId);
  const memberTwo = await addWorkspaceMember(workspaceId);
  const { project, columns } = await createProjectFixture({ workspaceId });
  const [task] = await db
    .insert(schema.taskTable)
    .values({
      projectId: project.id,
      columnId: columns.todo.id,
      userId: assignee.id,
      title: "Card",
      status: columns.todo.slug,
      number: 1,
      createdAt: new Date(Date.now() - 2 * DUE_DATE_DURATION_MS),
    })
    .returning();
  await db.insert(schema.taskMemberTable).values([
    { taskId: task.id, userId: memberOne.id },
    { taskId: task.id, userId: memberTwo.id },
    // The actor is a member too: still never notified about their own change.
    { taskId: task.id, userId: owner.user.id },
  ]);
  return { owner, assignee, memberOne, memberTwo, columns, task };
}

const notificationsOf = async (taskId: string, type: string) =>
  (
    await db
      .select()
      .from(schema.notificationTable)
      .where(eq(schema.notificationTable.resourceId, taskId))
  )
    .filter((notification) => notification.type === type)
    .map((notification) => notification.userId)
    .sort();

describe("card member notifications", () => {
  it("notifies the assignee and members of a status change, not the actor", async () => {
    const ctx = await fixture();
    await updateTaskStatus({
      id: ctx.task.id,
      status: ctx.columns.done.slug,
      currentUserId: ctx.owner.user.id,
    });
    expect(await notificationsOf(ctx.task.id, "task_status_changed")).toEqual(
      [ctx.assignee.id, ctx.memberOne.id, ctx.memberTwo.id].sort(),
    );
  });

  it("respects a member's notification preference", async () => {
    const ctx = await fixture();
    await db.insert(schema.userNotificationPreferenceTable).values({
      userId: ctx.memberOne.id,
      taskStatusChangeEnabled: false,
    });
    await updateTaskStatus({
      id: ctx.task.id,
      status: ctx.columns.done.slug,
      currentUserId: ctx.owner.user.id,
    });
    expect(await notificationsOf(ctx.task.id, "task_status_changed")).toEqual(
      [ctx.assignee.id, ctx.memberTwo.id].sort(),
    );
  });

  it("notifies members of a comment once, and mentioned people only as mentioned", async () => {
    const ctx = await fixture();
    await createComment(
      ctx.task.id,
      ctx.owner.user.id,
      `<p>Hi <span data-type="kaneo-mention" data-id="${ctx.memberOne.id}"></span></p>`,
    );
    expect(await notificationsOf(ctx.task.id, "task_comment")).toEqual(
      [ctx.assignee.id, ctx.memberTwo.id].sort(),
    );
    expect(await notificationsOf(ctx.task.id, "task_mention")).toEqual([
      ctx.memberOne.id,
    ]);
  });

  it("sends each member one due reminder", async () => {
    const ctx = await fixture();
    await db
      .update(schema.taskTable)
      .set({
        dueDate: new Date(
          Date.now() + (1440 - 5) * 60_000 - DUE_DATE_DURATION_MS,
        ),
      })
      .where(eq(schema.taskTable.id, ctx.task.id));

    await checkDueDateReminders();
    await checkDueDateReminders();

    expect(await notificationsOf(ctx.task.id, "due_date_reminder")).toEqual(
      [
        ctx.assignee.id,
        ctx.memberOne.id,
        ctx.memberTwo.id,
        ctx.owner.user.id,
      ].sort(),
    );
  });

  it("reminds an assignee who is also a member once", async () => {
    const ctx = await fixture();
    await db
      .insert(schema.taskMemberTable)
      .values({ taskId: ctx.task.id, userId: ctx.assignee.id });
    await db
      .update(schema.taskTable)
      .set({
        dueDate: new Date(
          Date.now() + (1440 - 5) * 60_000 - DUE_DATE_DURATION_MS,
        ),
      })
      .where(eq(schema.taskTable.id, ctx.task.id));
    await checkDueDateReminders();
    const ids = await notificationsOf(ctx.task.id, "due_date_reminder");
    expect(ids.filter((id) => id === ctx.assignee.id)).toHaveLength(1);
  });
});
