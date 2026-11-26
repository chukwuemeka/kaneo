import { and, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vite-plus/test";
import {
  drainAutomationRuns,
  registerAutomationSubscriber,
} from "../../apps/api/src/automation/subscribe";
import db, { schema } from "../../apps/api/src/database";
import moveTask from "../../apps/api/src/task/controllers/move-task";
import updateTaskStatus from "../../apps/api/src/task/controllers/update-task-status";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";
import { projectAccessApi } from "./helpers/project-access/project-access-api";

registerAutomationSubscriber();

const api = (path: string, init?: { method?: string; body?: unknown }) =>
  projectAccessApi()(`/automation${path}`, init);

beforeEach(resetTestDatabase);

async function seed() {
  const { user, workspace } = await createWorkspaceMember({ role: "owner" });
  const a = await createProjectFixture({ workspaceId: workspace.id });
  const b = await createProjectFixture({ workspaceId: workspace.id });
  mockAuthenticatedSession(user);
  const [task] = await db
    .insert(schema.taskTable)
    .values({
      projectId: a.project.id,
      title: "Travelling",
      status: a.columns.todo.slug,
      columnId: a.columns.todo.id,
      number: 1,
    })
    .returning();
  if (!task) throw new Error("Failed to seed task");
  return { user, a, b, task };
}

async function createRule(projectId: string, body: Record<string, unknown>) {
  const response = await api(`/project/${projectId}`, {
    method: "POST",
    body: { name: "Rule", ...body },
  });
  expect(response.status).toBe(200);
  return (await response.json()) as { id: string };
}

const projectChanged = (
  direction: "arrived" | "left",
  otherProjectId?: string,
) => ({
  kind: "event",
  event: "task.project_changed",
  direction,
  ...(otherProjectId ? { otherProjectId } : {}),
});

const commentAction = (template: string) => [{ type: "add_comment", template }];

const commentsOf = (taskId: string) =>
  db
    .select()
    .from(schema.activityTable)
    .where(
      and(
        eq(schema.activityTable.taskId, taskId),
        eq(schema.activityTable.type, "comment"),
      ),
    );

const runsOf = (automationId: string) =>
  db
    .select()
    .from(schema.automationRunTable)
    .where(eq(schema.automationRunTable.automationId, automationId));

const settle = async () => {
  for (let i = 0; i < 5; i++) await drainAutomationRuns();
};

describe("task.project_changed rules", () => {
  it("fires the arrived rule of the project the task moved to", async () => {
    const { user, a, b, task } = await seed();
    await createRule(b.project.id, {
      trigger: projectChanged("arrived"),
      conditions: [],
      actions: commentAction("welcome"),
    });

    await moveTask({
      taskId: task.id,
      destinationProjectId: b.project.id,
      currentUserId: user.id,
    });
    await settle();

    expect((await commentsOf(task.id)).map((c) => c.content)).toEqual([
      "welcome",
    ]);
    expect(a.project.id).not.toBe(b.project.id);
  });

  it("fires the left rule even though the task is now elsewhere", async () => {
    const { user, a, b, task } = await seed();
    const rule = await createRule(a.project.id, {
      trigger: projectChanged("left"),
      conditions: [],
      actions: commentAction("goodbye"),
    });

    await moveTask({
      taskId: task.id,
      destinationProjectId: b.project.id,
      currentUserId: user.id,
    });
    await settle();

    expect((await commentsOf(task.id)).map((c) => c.content)).toEqual([
      "goodbye",
    ]);
    const [record] = await runsOf(rule.id);
    expect(record?.status).toBe("succeeded");
  });

  it("does not fire when otherProjectId does not match", async () => {
    const { user, b, task } = await seed();
    const other = await createProjectFixture({
      workspaceId: (await db.select().from(schema.projectTable))[0]
        ?.workspaceId as string,
    });
    const rule = await createRule(b.project.id, {
      trigger: projectChanged("arrived", other.project.id),
      conditions: [],
      actions: commentAction("nope"),
    });

    await moveTask({
      taskId: task.id,
      destinationProjectId: b.project.id,
      currentUserId: user.id,
    });
    await settle();

    expect(await commentsOf(task.id)).toEqual([]);
    expect(await runsOf(rule.id)).toEqual([]);
  });

  it("fires the arrived rule after a card button moves the task", async () => {
    const { a, b, task } = await seed();
    const [button] = await db
      .insert(schema.automationTable)
      .values({
        projectId: a.project.id,
        name: "Move",
        kind: "manual_card",
        trigger: { kind: "manual_card" } as never,
        conditions: [],
        actions: [
          { type: "move_to_project", targetProjectId: b.project.id },
        ] as never,
      })
      .returning();
    if (!button) throw new Error("Failed to save button");
    const arrived = await createRule(b.project.id, {
      trigger: projectChanged("arrived"),
      conditions: [],
      actions: commentAction("arrived"),
    });

    // Only a move no automation caused may fire this one.
    const manualOnly = await createRule(b.project.id, {
      trigger: projectChanged("arrived"),
      conditions: [{ type: "not_triggered_by_automation" }],
      actions: commentAction("manual only"),
    });

    const response = await api(`/${button.id}/run`, {
      method: "POST",
      body: { taskId: task.id },
    });
    expect(response.status).toBe(200);
    await settle();

    expect((await commentsOf(task.id)).map((c) => c.content)).toEqual([
      "arrived",
    ]);
    const [record] = await runsOf(arrived.id);
    expect(record?.status).toBe("succeeded");
    expect(record?.triggerEvent).toBe("task.project_changed");
    // The button's id travelled in the payload, so this rule saw an automation.
    expect(await runsOf(manualOnly.id)).toEqual([]);
  });

  it("stops a loop of projects moving the task back and forth", async () => {
    const { user, a, b, task } = await seed();
    const toB = await createRule(a.project.id, {
      trigger: projectChanged("arrived"),
      conditions: [],
      actions: [{ type: "move_to_project", targetProjectId: b.project.id }],
    });
    const toA = await createRule(b.project.id, {
      trigger: projectChanged("arrived"),
      conditions: [],
      actions: [{ type: "move_to_project", targetProjectId: a.project.id }],
    });

    await moveTask({
      taskId: task.id,
      destinationProjectId: b.project.id,
      currentUserId: user.id,
    });
    await settle();

    const runs = [...(await runsOf(toA.id)), ...(await runsOf(toB.id))];
    expect(runs.length).toBeGreaterThan(1);
    expect(runs.length).toBeLessThan(10);
    expect(runs.some((run) => run.status === "loop_stopped")).toBe(true);
  });

  it("does not run a column move rule for a project move", async () => {
    const { user, a, b, task } = await seed();
    const column = await createRule(b.project.id, {
      trigger: { kind: "event", event: "task.moved" },
      conditions: [],
      actions: commentAction("column"),
    });
    const sourceColumn = await createRule(a.project.id, {
      trigger: { kind: "event", event: "task.moved" },
      conditions: [],
      actions: commentAction("column"),
    });

    await moveTask({
      taskId: task.id,
      destinationProjectId: b.project.id,
      currentUserId: user.id,
    });
    await settle();

    expect(await runsOf(column.id)).toEqual([]);
    expect(await runsOf(sourceColumn.id)).toEqual([]);
    expect(await commentsOf(task.id)).toEqual([]);

    // A real column change still fires it.
    await updateTaskStatus({
      id: task.id,
      status: b.columns.done.slug,
      currentUserId: user.id,
    });
    await settle();
    expect(await runsOf(column.id)).toHaveLength(1);
  });
});
