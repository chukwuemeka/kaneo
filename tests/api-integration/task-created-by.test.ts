import { eq } from "drizzle-orm";
import { beforeEach, expect, it } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import { createApp } from "../../apps/api/src/index";
import { createNextOccurrence } from "../../apps/api/src/task/recurrence/create-next-occurrence";
import getTasks from "../../apps/api/src/task/controllers/get-tasks";
import { mockAnonymousSession, mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";
import { createReadSurfaceReader } from "./helpers/read-surface-reader";

beforeEach(resetTestDatabase);

const json = { "content-type": "application/json" };

async function seed() {
  const member = await createWorkspaceMember();
  const { project, columns } = await createProjectFixture({
    workspaceId: member.workspace.id,
  });
  const { app } = createApp();
  return { member, project, columns, app };
}

function create(
  app: ReturnType<typeof createApp>["app"],
  projectId: string,
  headers: Record<string, string> = {},
) {
  return app.request(`/api/task/${projectId}`, {
    method: "POST",
    headers: { ...json, ...headers },
    body: JSON.stringify({
      title: "New",
      status: "to-do",
      description: "",
      priority: "low",
    }),
  });
}

it("sets and exposes created_by on create, and copies attribute the copier", async () => {
  const { member, project, app } = await seed();
  const other = await createWorkspaceMember();
  await db.insert(schema.workspaceUserTable).values({
    workspaceId: member.workspace.id,
    userId: other.user.id,
    role: "member",
    joinedAt: new Date(),
  });
  mockAuthenticatedSession(member.user);
  const response = await create(app, project.id);
  expect(response.status).toBe(200);
  const task = (await response.json()) as { id: string; createdBy: string };
  expect(task.createdBy).toBe(member.user.id);

  mockAuthenticatedSession(other.user);
  const copy = await app.request(`/api/task/duplicate/${task.id}`, {
    method: "POST",
    headers: json,
    body: JSON.stringify({}),
  });
  expect(copy.status).toBe(200);
  const copied = (await copy.json()) as { createdBy: string };
  expect(copied.createdBy).toBe(other.user.id);

  mockAuthenticatedSession(member.user);
  const detail = await app.request(`/api/task/${task.id}`);
  expect(((await detail.json()) as { createdBy: string }).createdBy).toBe(
    member.user.id,
  );
  const board = await getTasks(project.id, {}, member.user.id);
  expect(board.data.columns.flatMap((column) => column.tasks)[0]).toMatchObject(
    { createdBy: expect.any(String) },
  );
});

it("keeps the source creator on recurrence occurrences", async () => {
  const { member, project, columns } = await seed();
  await db
    .update(schema.projectTable)
    .set({ lastTaskNumber: 1 })
    .where(eq(schema.projectTable.id, project.id));
  const [task] = await db
    .insert(schema.taskTable)
    .values({
      projectId: project.id,
      columnId: columns.done.id,
      status: "done",
      title: "Weekly",
      number: 1,
      position: 1,
      createdBy: member.user.id,
      startDate: new Date("2026-03-09T00:00:00.000Z"),
      dueDate: new Date("2026-03-10T00:00:00.000Z"),
      recurrence: { frequency: "weekly", interval: 1, timeZone: "UTC" },
    })
    .returning();
  const actor = await createWorkspaceMember();
  const next = await createNextOccurrence(task.id, actor.user.id);
  expect(next?.id).toBeDefined();
  const [row] = await db
    .select()
    .from(schema.taskTable)
    .where(eq(schema.taskTable.id, next!.id));
  expect(row?.createdBy).toBe(member.user.id);
});

it("attributes an API-key create to the key's owner", async () => {
  const { app } = createApp();
  const reader = await createReadSurfaceReader("api-key", {
    task: ["read", "create"],
    project: ["read"],
    workspace: ["read"],
  });
  const { project } = await createProjectFixture({
    workspaceId: reader.workspace.id,
  });
  const response = await create(app, project.id, reader.headers);
  expect(response.status, await response.clone().text()).toBe(200);
  expect(((await response.json()) as { createdBy: string }).createdBy).toBe(
    reader.user.id,
  );
});

it("omits created_by on public boards", async () => {
  const { member, project, app } = await seed();
  await db
    .update(schema.projectTable)
    .set({ isPublic: true })
    .where(eq(schema.projectTable.id, project.id));
  await db.insert(schema.taskTable).values({
    projectId: project.id,
    title: "Public",
    number: 1,
    createdBy: member.user.id,
  });
  mockAnonymousSession();
  const response = await app.request(`/api/public-project/${project.id}`);
  expect(response.status).toBe(200);
  const text = await response.text();
  expect(text).toContain("Public");
  expect(text).not.toContain("createdBy");
  expect(text).not.toContain(member.user.id);
});
