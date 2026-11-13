import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { runAutomation } from "../../apps/api/src/automation/run";
import {
  drainAutomationRuns,
  registerAutomationSubscriber,
} from "../../apps/api/src/automation/subscribe";
import db, { schema } from "../../apps/api/src/database";
import { resolveTargetStatus } from "../../apps/api/src/plugins/github/utils/resolve-column";
import updateTaskAssignee from "../../apps/api/src/task/controllers/update-task-assignee";
import updateTaskStatus from "../../apps/api/src/task/controllers/update-task-status";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";
import { projectAccessApi } from "./helpers/project-access/project-access-api";

// Lets a test hold event runs open to prove the request does not wait.
let gate: Promise<void> | null = null;
vi.mock("../../apps/api/src/automation/run", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../../apps/api/src/automation/run")>();
  return {
    ...actual,
    runAutomation: vi.fn(
      async (...args: Parameters<typeof actual.runAutomation>) => {
        if (gate) await gate;
        return actual.runAutomation(...args);
      },
    ),
  };
});

registerAutomationSubscriber();

const api = (path: string, init?: { method?: string; body?: unknown }) =>
  projectAccessApi()(`/automation${path}`, init);

async function seed() {
  const owner = await createWorkspaceMember({ role: "owner" });
  const { project, columns } = await createProjectFixture({
    workspaceId: owner.workspace.id,
  });
  mockAuthenticatedSession(owner.user);
  const [task] = await db
    .insert(schema.taskTable)
    .values({
      projectId: project.id,
      title: "Ship it",
      status: columns.todo.slug,
      columnId: columns.todo.id,
      number: 1,
    })
    .returning();
  if (!task) throw new Error("Failed to seed");
  return { user: owner.user, project, columns, task };
}

async function createRule(projectId: string, body: Record<string, unknown>) {
  const response = await api(`/project/${projectId}`, {
    method: "POST",
    body: { name: "Rule", ...body },
  });
  expect(response.status).toBe(200);
  return (await response.json()) as { id: string };
}

const runsOf = (automationId: string) =>
  db
    .select()
    .from(schema.automationRunTable)
    .where(eq(schema.automationRunTable.automationId, automationId));

const loadTask = async (id: string) =>
  (
    await db.select().from(schema.taskTable).where(eq(schema.taskTable.id, id))
  )[0];

beforeEach(async () => {
  await resetTestDatabase();
  gate = null;
  vi.mocked(runAutomation).mockClear();
});

describe("event-triggered automations", () => {
  it("runs a rule's actions once when a task moves to a final column", async () => {
    const { user, project, columns, task } = await seed();
    const rule = await createRule(project.id, {
      trigger: { kind: "event", event: "task.moved" },
      conditions: [{ type: "column_is_final", value: true }],
      actions: [{ type: "set_priority", priority: "high" }],
    });

    await updateTaskStatus({
      id: task.id,
      status: columns.inReview.slug,
      currentUserId: user.id,
    });
    // Runs reload the task, so let the first move's run see in-review.
    await drainAutomationRuns();
    await updateTaskStatus({
      id: task.id,
      status: columns.done.slug,
      currentUserId: user.id,
    });
    await drainAutomationRuns();

    const runs = await runsOf(rule.id);
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({
      status: "succeeded",
      triggerEvent: "task.status_changed",
      triggeredByUserId: user.id,
    });
    expect((await loadTask(task.id))?.priority).toBe("high");
  });

  it("filters task.moved on the destination column", async () => {
    const { user, project, columns, task } = await seed();
    const rule = await createRule(project.id, {
      trigger: {
        kind: "event",
        event: "task.moved",
        toColumnId: columns.done.id,
      },
      actions: [{ type: "set_priority", priority: "high" }],
    });

    await updateTaskStatus({
      id: task.id,
      status: columns.inReview.slug,
      currentUserId: user.id,
    });
    await drainAutomationRuns();
    expect(await runsOf(rule.id)).toHaveLength(0);
  });

  it("stops two rules that trigger each other with loop_stopped", async () => {
    const { user, project, columns, task } = await seed();
    const toReview = await createRule(project.id, {
      trigger: {
        kind: "event",
        event: "task.moved",
        toColumnId: columns.done.id,
      },
      actions: [{ type: "move_to_column", columnId: columns.inReview.id }],
    });
    const toDone = await createRule(project.id, {
      trigger: {
        kind: "event",
        event: "task.moved",
        toColumnId: columns.inReview.id,
      },
      actions: [{ type: "move_to_column", columnId: columns.done.id }],
    });

    await updateTaskStatus({
      id: task.id,
      status: columns.done.slug,
      currentUserId: user.id,
    });
    await drainAutomationRuns();

    const first = await runsOf(toReview.id);
    expect(first.map((run) => run.status).sort()).toEqual([
      "loop_stopped",
      "succeeded",
    ]);
    expect((await runsOf(toDone.id)).map((run) => run.status)).toEqual([
      "succeeded",
    ]);
    expect((await loadTask(task.id))?.columnId).toBe(columns.done.id);
  });

  it("does not hold the request while rules run", async () => {
    const { user, project, columns, task } = await seed();
    const rule = await createRule(project.id, {
      trigger: { kind: "event", event: "task.moved" },
      actions: [{ type: "set_priority", priority: "high" }],
    });
    let release!: () => void;
    gate = new Promise((resolve) => {
      release = resolve;
    });

    await updateTaskStatus({
      id: task.id,
      status: columns.done.slug,
      currentUserId: user.id,
    });
    // The change is saved and returned while the rule is still waiting.
    expect((await loadTask(task.id))?.priority).not.toBe("high");
    expect(await runsOf(rule.id)).toHaveLength(0);

    release();
    await drainAutomationRuns();
    expect(await runsOf(rule.id)).toHaveLength(1);
  });

  it("does not run a disabled rule", async () => {
    const { user, project, columns, task } = await seed();
    const rule = await createRule(project.id, {
      trigger: { kind: "event", event: "task.moved" },
      actions: [{ type: "set_priority", priority: "high" }],
    });
    // Warm the cache first, so this also proves the toggle invalidates it.
    await updateTaskStatus({
      id: task.id,
      status: columns.inReview.slug,
      currentUserId: user.id,
    });
    await drainAutomationRuns();
    expect(await runsOf(rule.id)).toHaveLength(1);

    const toggled = await api(`/${rule.id}/enabled`, {
      method: "PUT",
      body: { enabled: false },
    });
    expect(toggled.status).toBe(200);
    await updateTaskStatus({
      id: task.id,
      status: columns.done.slug,
      currentUserId: user.id,
    });
    await drainAutomationRuns();
    expect(await runsOf(rule.id)).toHaveLength(1);
  });

  it("keeps migrated integration rules moving tasks, without a second run", async () => {
    const { user, project, columns, task } = await seed();
    await db.insert(schema.integrationTable).values({
      projectId: project.id,
      type: "github",
      config: JSON.stringify({
        repositoryOwner: "owner",
        repositoryName: "repo",
      }),
    });
    const rule = await createRule(project.id, {
      trigger: {
        kind: "event",
        event: "integration",
        integrationType: "github",
        eventType: "pr_merged",
      },
      actions: [{ type: "move_to_column", columnId: columns.done.id }],
    });

    const target = await resolveTargetStatus(
      project.id,
      "pr_merged",
      columns.todo.slug,
    );
    expect(target).toBe(columns.done.slug);

    // Forge sync then writes the move; the subscriber must not repeat it.
    await updateTaskStatus({
      id: task.id,
      status: target,
      currentUserId: user.id,
    });
    await drainAutomationRuns();
    expect(await runsOf(rule.id)).toHaveLength(0);
    expect((await loadTask(task.id))?.columnId).toBe(columns.done.id);
  });
  it("runs filtered rules when a card is dragged through the reorder route", async () => {
    const { project, columns, task } = await seed();
    const rule = await createRule(project.id, {
      trigger: {
        kind: "event",
        event: "task.moved",
        fromColumnId: columns.todo.id,
        toColumnId: columns.done.id,
      },
      actions: [{ type: "set_priority", priority: "high" }],
    });

    const response = await projectAccessApi()("/task/reorder", {
      method: "POST",
      body: {
        projectId: project.id,
        tasks: [{ id: task.id, position: 0, status: columns.done.slug }],
      },
    });
    expect(response.status).toBe(200);
    await drainAutomationRuns();

    expect((await runsOf(rule.id)).map((run) => run.status)).toEqual([
      "succeeded",
    ]);
  });

  it("filters task.moved on the source column", async () => {
    const { user, project, columns, task } = await seed();
    const rule = await createRule(project.id, {
      trigger: {
        kind: "event",
        event: "task.moved",
        fromColumnId: columns.inReview.id,
      },
      actions: [{ type: "set_priority", priority: "high" }],
    });

    await updateTaskStatus({
      id: task.id,
      status: columns.inReview.slug,
      currentUserId: user.id,
    });
    await drainAutomationRuns();
    expect(await runsOf(rule.id)).toHaveLength(0);

    await updateTaskStatus({
      id: task.id,
      status: columns.done.slug,
      currentUserId: user.id,
    });
    await drainAutomationRuns();
    expect(await runsOf(rule.id)).toHaveLength(1);
  });

  it("runs assignee rules when a task is unassigned", async () => {
    const { user, project, task } = await seed();
    await db
      .update(schema.taskTable)
      .set({ userId: user.id })
      .where(eq(schema.taskTable.id, task.id));
    const rule = await createRule(project.id, {
      trigger: { kind: "event", event: "task.assignee_changed" },
      actions: [{ type: "set_priority", priority: "high" }],
    });

    await updateTaskAssignee({
      id: task.id,
      userId: null,
      currentUserId: user.id,
    });
    await drainAutomationRuns();
    expect(await runsOf(rule.id)).toHaveLength(1);
  });

  it("does not run rules in an archived workspace", async () => {
    const { user, project, columns, task } = await seed();
    const rule = await createRule(project.id, {
      trigger: { kind: "event", event: "task.moved" },
      actions: [{ type: "set_priority", priority: "high" }],
    });
    await db
      .update(schema.workspaceTable)
      .set({ archivedAt: new Date() })
      .where(eq(schema.workspaceTable.id, project.workspaceId));

    await updateTaskStatus({
      id: task.id,
      status: columns.done.slug,
      currentUserId: user.id,
    });
    await drainAutomationRuns();
    expect(await runsOf(rule.id)).toHaveLength(0);
  });

  it("does not run rules in an archived project", async () => {
    const { user, project, columns, task } = await seed();
    const rule = await createRule(project.id, {
      trigger: { kind: "event", event: "task.moved" },
      actions: [{ type: "set_priority", priority: "high" }],
    });
    await db
      .update(schema.projectTable)
      .set({ archivedAt: new Date() })
      .where(eq(schema.projectTable.id, project.id));

    await updateTaskStatus({
      id: task.id,
      status: columns.done.slug,
      currentUserId: user.id,
    });
    await drainAutomationRuns();
    expect(await runsOf(rule.id)).toHaveLength(0);
  });

  it("uses a rule's new filter right after it is edited", async () => {
    const { user, project, columns, task } = await seed();
    const rule = await createRule(project.id, {
      trigger: {
        kind: "event",
        event: "task.moved",
        toColumnId: columns.done.id,
      },
      actions: [{ type: "set_priority", priority: "high" }],
    });
    // Load the cache with the old filter.
    await updateTaskStatus({
      id: task.id,
      status: columns.inReview.slug,
      currentUserId: user.id,
    });
    await drainAutomationRuns();
    expect(await runsOf(rule.id)).toHaveLength(0);

    const edited = await api(`/${rule.id}`, {
      method: "PUT",
      body: {
        trigger: {
          kind: "event",
          event: "task.moved",
          toColumnId: columns.todo.id,
        },
      },
    });
    expect(edited.status).toBe(200);
    await updateTaskStatus({
      id: task.id,
      status: columns.todo.slug,
      currentUserId: user.id,
    });
    await drainAutomationRuns();
    expect(await runsOf(rule.id)).toHaveLength(1);
  });
});
