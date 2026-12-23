import { and, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import { publishEvent } from "../../apps/api/src/events";
import { createApp } from "../../apps/api/src/index";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";

vi.mock("../../apps/api/src/events", async (original) => ({
  ...(await original<object>()),
  publishEvent: vi.fn(async () => undefined),
}));

beforeEach(async () => {
  await resetTestDatabase();
  vi.clearAllMocks();
});

async function setup() {
  const owner = await createWorkspaceMember({ userName: "Owner" });
  const { project, columns } = await createProjectFixture({
    workspaceId: owner.workspace.id,
  });
  const [task] = await db
    .insert(schema.taskTable)
    .values({
      projectId: project.id,
      columnId: columns.todo.id,
      title: "Card",
      status: "to-do",
      number: 1,
      position: 1,
    })
    .returning();
  const [teammate] = await db
    .insert(schema.userTable)
    .values({
      id: "teammate",
      email: "teammate@example.com",
      emailVerified: true,
      name: "Teammate",
    })
    .returning();
  await db.insert(schema.workspaceUserTable).values({
    workspaceId: owner.workspace.id,
    userId: teammate.id,
    role: "member",
    joinedAt: new Date(),
  });
  mockAuthenticatedSession(owner.user);
  const { app } = createApp();
  const json = { "Content-Type": "application/json" };
  const add = (userId: string) =>
    app.request(`/api/task/${task.id}/members`, {
      method: "POST",
      headers: json,
      body: JSON.stringify({ userId }),
    });
  const remove = (userId: string) =>
    app.request(`/api/task/${task.id}/members/${userId}`, {
      method: "DELETE",
    });
  return { app, owner, project, task, teammate, add, remove };
}

describe("task members", () => {
  it("adds a member, shows it on the board and the task, and is idempotent", async () => {
    const { app, owner, project, task, teammate, add } = await setup();

    const first = await add(teammate.id);
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({
      members: [{ id: teammate.id, name: "Teammate", image: null }],
    });
    expect((await add(teammate.id)).status).toBe(200);

    const board = await (
      await app.request(`/api/task/tasks/${project.id}`)
    ).json();
    const boardTask = board.data.columns
      .flatMap((column: { tasks: { id: string }[] }) => column.tasks)
      .find((t: { id: string }) => t.id === task.id);
    expect(boardTask.memberIds).toEqual([teammate.id]);
    expect(boardTask.members).toBeUndefined();

    const detail = await (await app.request(`/api/task/${task.id}`)).json();
    expect(detail.members).toEqual([
      { id: teammate.id, name: "Teammate", image: null },
    ]);

    const activities = await db
      .select()
      .from(schema.activityTable)
      .where(eq(schema.activityTable.type, "member_added"));
    expect(activities).toHaveLength(1);
    expect(activities[0].userId).toBe(owner.user.id);
    expect(activities[0].eventData).toMatchObject({ memberId: teammate.id });
  });

  it("publishes task.updated once per real change", async () => {
    const { task, teammate, add, remove } = await setup();
    await add(teammate.id);
    await add(teammate.id);
    await remove(teammate.id);
    const updates = vi
      .mocked(publishEvent)
      .mock.calls.filter(([name]) => name === "task.updated");
    expect(updates).toHaveLength(2);
    expect(updates[0][1]).toMatchObject({ taskId: task.id });
  });

  it("removes a member and returns 404 for a non-member", async () => {
    const { task, teammate, add, remove } = await setup();
    await add(teammate.id);
    const removed = await remove(teammate.id);
    expect(removed.status).toBe(200);
    expect(await removed.json()).toEqual({ members: [] });
    expect((await remove(teammate.id)).status).toBe(404);
    const rows = await db
      .select()
      .from(schema.taskMemberTable)
      .where(and(eq(schema.taskMemberTable.taskId, task.id)));
    expect(rows).toHaveLength(0);
    const types = (await db.select().from(schema.activityTable)).map(
      (activity) => activity.type,
    );
    expect(types).toContain("member_removed");
  });

  it("rejects users outside the workspace with 400", async () => {
    const { add } = await setup();
    const outsider = await createWorkspaceMember({ userName: "Outsider" });
    expect((await add(outsider.user.id)).status).toBe(400);
    expect((await add("missing-user")).status).toBe(400);
  });

  it("does not let a read-only member add people", async () => {
    const { owner, task, teammate, app } = await setup();
    await db.insert(schema.workspaceRoleTable).values({
      workspaceId: owner.workspace.id,
      role: "viewer",
      permission: JSON.stringify({
        task: ["read"],
        project: ["read"],
        workspace: ["read"],
      }),
    });
    await db
      .update(schema.workspaceUserTable)
      .set({ role: "viewer" })
      .where(eq(schema.workspaceUserTable.userId, teammate.id));
    mockAuthenticatedSession(teammate);
    const response = await app.request(`/api/task/${task.id}/members`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: teammate.id }),
    });
    expect(response.status).toBe(403);
  });

  it("omits members from public boards", async () => {
    const { app, project, teammate, add } = await setup();
    await add(teammate.id);
    await db
      .update(schema.projectTable)
      .set({ isPublic: true })
      .where(eq(schema.projectTable.id, project.id));
    const response = await app.request(`/api/public-project/${project.id}`);
    expect(response.status).toBe(200);
    const text = await response.text();
    expect(text).not.toContain("memberIds");
    expect(text).not.toContain(teammate.id);
  });
});
