import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import {
  drainAutomationRuns,
  registerAutomationSubscriber,
} from "../../apps/api/src/automation/subscribe";
import db, { schema } from "../../apps/api/src/database";
import { publishEvent } from "../../apps/api/src/events";
import createTask from "../../apps/api/src/task/controllers/create-task";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";
import { addWorkspaceMember } from "./helpers/project-access/add-workspace-member";
import { projectAccessApi } from "./helpers/project-access/project-access-api";
import { restrictToProjects } from "./helpers/project-access/restrict-to-projects";

vi.mock("../../apps/api/src/events", async (original) => {
  const actual = await original<typeof import("../../apps/api/src/events")>();
  return { ...actual, publishEvent: vi.fn(actual.publishEvent) };
});

registerAutomationSubscriber();
beforeEach(async () => {
  await resetTestDatabase();
  vi.clearAllMocks();
});

const api = (path: string, init?: { method?: string; body?: unknown }) =>
  projectAccessApi()(`/automation${path}`, init);

async function seed() {
  const owner = await createWorkspaceMember({ role: "owner" });
  const a = await createProjectFixture({ workspaceId: owner.workspace.id });
  const b = await createProjectFixture({ workspaceId: owner.workspace.id });
  mockAuthenticatedSession(owner.user);
  return { owner, a, b };
}

const saveOnCreate = (projectId: string, action: Record<string, unknown>) =>
  api(`/project/${projectId}`, {
    method: "POST",
    body: {
      name: "Add people",
      trigger: { kind: "event", event: "task.created" },
      actions: [{ type: "add_members", ...action }],
    },
  });

const membersOf = async (taskId: string) =>
  (
    await db
      .select({ userId: schema.taskMemberTable.userId })
      .from(schema.taskMemberTable)
      .where(eq(schema.taskMemberTable.taskId, taskId))
  )
    .map((row) => row.userId)
    .sort();

async function createAndRun(
  ctx: Awaited<ReturnType<typeof seed>>,
  projectId = ctx.a.project.id,
) {
  const created = await createTask({
    projectId,
    currentUserId: ctx.owner.user.id,
    title: "New card",
    status: ctx.a.columns.todo.slug,
  });
  await drainAutomationRuns();
  return created;
}

describe("add_members action", () => {
  it("adds the actor and a specific user, publishes once and writes attributed activity", async () => {
    const ctx = await seed();
    const teammate = await addWorkspaceMember(ctx.owner.workspace.id);
    const saved = await saveOnCreate(ctx.a.project.id, {
      users: [teammate.id],
      actor: true,
    });
    expect(saved.status).toBe(200);
    const rule = (await saved.json()) as { id: string; name: string };
    vi.mocked(publishEvent).mockClear();

    const task = await createAndRun(ctx);

    expect(await membersOf(task.id)).toEqual(
      [ctx.owner.user.id, teammate.id].sort(),
    );
    const updates = vi
      .mocked(publishEvent)
      .mock.calls.filter(
        ([name, data]) =>
          name === "task.updated" &&
          (data as { taskId?: string }).taskId === task.id,
      );
    expect(updates).toHaveLength(1);
    const activities = await db
      .select()
      .from(schema.activityTable)
      .where(eq(schema.activityTable.type, "member_added"));
    expect(activities).toHaveLength(2);
    expect(activities[0]?.eventData).toMatchObject({
      automation: { id: rule.id, name: rule.name },
    });
  });

  it("resolves the originator from the task creator", async () => {
    const ctx = await seed();
    await saveOnCreate(ctx.a.project.id, { originator: true });
    const task = await createAndRun(ctx);
    expect(await membersOf(task.id)).toEqual([ctx.owner.user.id]);
  });

  it("skips someone without project access and records them", async () => {
    const ctx = await seed();
    const blocked = await addWorkspaceMember(ctx.owner.workspace.id);
    await restrictToProjects(ctx.owner.workspace.id, blocked.id, [
      ctx.b.project.id,
    ]);
    const teammate = await addWorkspaceMember(ctx.owner.workspace.id);
    const saved = await saveOnCreate(ctx.a.project.id, {
      users: [blocked.id, teammate.id],
    });
    const rule = (await saved.json()) as { id: string };

    const task = await createAndRun(ctx);

    expect(await membersOf(task.id)).toEqual([teammate.id]);
    const [run] = await db
      .select()
      .from(schema.automationRunTable)
      .where(eq(schema.automationRunTable.automationId, rule.id));
    expect(run?.status).toBe("succeeded");
    expect(JSON.stringify(run?.stepResults)).toContain(blocked.id);
  });

  it("rejects people outside the workspace on save, and empty rules", async () => {
    const ctx = await seed();
    const outsider = await createWorkspaceMember();
    expect(
      (await saveOnCreate(ctx.a.project.id, { users: [outsider.user.id] }))
        .status,
    ).toBe(400);
    expect((await saveOnCreate(ctx.a.project.id, { users: [] })).status).toBe(
      400,
    );
  });
});
