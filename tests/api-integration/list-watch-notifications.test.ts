import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import "../../apps/api/src/notification";
import createComment from "../../apps/api/src/activity/controllers/create-comment";
import db, { schema } from "../../apps/api/src/database";
import { checkDueDateReminders } from "../../apps/api/src/scheduler/due-date-reminders";
import { DUE_DATE_DURATION_MS } from "../../apps/api/src/scheduler/reminder-timing";
import createTask from "../../apps/api/src/task/controllers/create-task";
import moveTask from "../../apps/api/src/task/controllers/move-task";
import updateTaskStatus from "../../apps/api/src/task/controllers/update-task-status";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";
import { addWorkspaceMember } from "./helpers/project-access/add-workspace-member";

vi.mock("../../apps/api/src/events", async (original) => {
  const events = await original<typeof import("../../apps/api/src/events")>();
  return {
    ...events,
    publishEvent: (...args: Parameters<typeof events.publishEvent>) =>
      events.publishEvent(args[0], args[1], { waitForHandlers: true }),
  };
});

beforeEach(resetTestDatabase);

async function fixture() {
  const owner = await createWorkspaceMember({ role: "owner" });
  const workspaceId = owner.workspace.id;
  const watcher = await addWorkspaceMember(workspaceId);
  const other = await addWorkspaceMember(workspaceId);
  const { project, columns } = await createProjectFixture({ workspaceId });
  const second = await createProjectFixture({ workspaceId, name: "Second" });
  const [task] = await db
    .insert(schema.taskTable)
    .values({
      projectId: project.id,
      columnId: columns.todo.id,
      title: "Card",
      status: columns.todo.slug,
      number: 900,
      createdAt: new Date(Date.now() - 2 * DUE_DATE_DURATION_MS),
    })
    .returning();
  const watch = (columnId: string, userId = watcher.id) =>
    db.insert(schema.columnWatchTable).values({ columnId, userId });
  return { owner, watcher, other, project, columns, second, task, watch };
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

const allOf = async (type: string) =>
  (
    await db
      .select()
      .from(schema.notificationTable)
      .where(eq(schema.notificationTable.type, type))
  )
    .map((notification) => notification.userId)
    .sort();

describe("list watcher notifications", () => {
  it("notifies watchers of a card created in the list, not the creator", async () => {
    const ctx = await fixture();
    await ctx.watch(ctx.columns.todo.id);
    await ctx.watch(ctx.columns.todo.id, ctx.owner.user.id);
    await createTask({
      projectId: ctx.project.id,
      currentUserId: ctx.owner.user.id,
      title: "New card",
      status: ctx.columns.todo.slug,
    });
    expect(await allOf("list_card_added")).toEqual([ctx.watcher.id]);
  });

  it("notifies source watchers on move out and destination watchers on move in", async () => {
    const ctx = await fixture();
    await ctx.watch(ctx.columns.todo.id);
    await ctx.watch(ctx.columns.done.id, ctx.other.id);
    await updateTaskStatus({
      id: ctx.task.id,
      status: ctx.columns.done.slug,
      currentUserId: ctx.owner.user.id,
    });
    expect(await notificationsOf(ctx.task.id, "list_card_removed")).toEqual([
      ctx.watcher.id,
    ]);
    expect(await notificationsOf(ctx.task.id, "list_card_added")).toEqual([
      ctx.other.id,
    ]);
    // Moves are announced as list events, not as a status change as well.
    expect(await notificationsOf(ctx.task.id, "task_status_changed")).toEqual(
      [],
    );
  });

  it("covers moves to another project", async () => {
    const ctx = await fixture();
    await ctx.watch(ctx.columns.todo.id);
    await ctx.watch(ctx.second.columns.todo.id, ctx.other.id);
    await moveTask({
      taskId: ctx.task.id,
      destinationProjectId: ctx.second.project.id,
      destinationStatus: ctx.second.columns.todo.slug,
      currentUserId: ctx.owner.user.id,
    });
    expect(await notificationsOf(ctx.task.id, "list_card_removed")).toEqual([
      ctx.watcher.id,
    ]);
    expect(await notificationsOf(ctx.task.id, "list_card_added")).toEqual([
      ctx.other.id,
    ]);
  });

  it("does not repeat a list notice for a watcher who is a member", async () => {
    const ctx = await fixture();
    await ctx.watch(ctx.columns.todo.id);
    await db
      .insert(schema.taskMemberTable)
      .values({ taskId: ctx.task.id, userId: ctx.watcher.id });
    await updateTaskStatus({
      id: ctx.task.id,
      status: ctx.columns.done.slug,
      currentUserId: ctx.owner.user.id,
    });
    expect(await allOf("list_card_removed")).toEqual([]);
    expect(await notificationsOf(ctx.task.id, "task_status_changed")).toEqual([
      ctx.watcher.id,
    ]);
  });

  it("notifies a watcher of a comment once, even as a member", async () => {
    const ctx = await fixture();
    await ctx.watch(ctx.columns.todo.id);
    await db
      .insert(schema.taskMemberTable)
      .values({ taskId: ctx.task.id, userId: ctx.watcher.id });
    await createComment(ctx.task.id, ctx.owner.user.id, "<p>Hello</p>");
    expect(await notificationsOf(ctx.task.id, "task_comment")).toEqual([
      ctx.watcher.id,
    ]);
  });

  it("sends nothing when the status change preference is off", async () => {
    const ctx = await fixture();
    await ctx.watch(ctx.columns.todo.id);
    await db.insert(schema.userNotificationPreferenceTable).values({
      userId: ctx.watcher.id,
      taskStatusChangeEnabled: false,
    });
    await updateTaskStatus({
      id: ctx.task.id,
      status: ctx.columns.done.slug,
      currentUserId: ctx.owner.user.id,
    });
    await createTask({
      projectId: ctx.project.id,
      currentUserId: ctx.owner.user.id,
      title: "Another",
      status: ctx.columns.todo.slug,
    });
    expect(await allOf("list_card_removed")).toEqual([]);
    expect(await allOf("list_card_added")).toEqual([]);
  });

  it("sends a watcher one due reminder", async () => {
    const ctx = await fixture();
    await ctx.watch(ctx.columns.todo.id);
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
    expect(await notificationsOf(ctx.task.id, "due_date_reminder")).toEqual([
      ctx.watcher.id,
    ]);
  });
});
