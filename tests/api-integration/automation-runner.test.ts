import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import "../../apps/api/src/activity";
import {
  type RunnableAutomation,
  runAutomation,
} from "../../apps/api/src/automation/run";
import db, { schema } from "../../apps/api/src/database";
import {
  eventContext,
  publishEvent,
  subscribeToEvent,
} from "../../apps/api/src/events";
import { resetTestDatabase } from "./helpers/database";
import { restrictToProjects } from "./helpers/project-access/restrict-to-projects";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";

// Record events while still delivering them, so activity subscribers run.
vi.mock("../../apps/api/src/events", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../../apps/api/src/events")>();
  return { ...actual, publishEvent: vi.fn(actual.publishEvent) };
});

const published = vi.mocked(publishEvent);

async function seed(role = "member") {
  const { user, workspace } = await createWorkspaceMember({
    userName: "Ada",
    role,
  });
  const { project, columns } = await createProjectFixture({
    workspaceId: workspace.id,
  });
  const [task] = await db
    .insert(schema.taskTable)
    .values({
      projectId: project.id,
      title: "Ship it",
      status: "to-do",
      columnId: columns.todo.id,
      number: 1,
    })
    .returning();
  const [label] = await db
    .insert(schema.labelTable)
    .values({ name: "shipped", color: "#00aa00", workspaceId: workspace.id })
    .returning();
  if (!task || !label) throw new Error("Failed to seed");
  return { user, workspace, project, columns, task, label };
}

async function saveAutomation(
  values: Omit<RunnableAutomation, "id" | "createdBy"> & {
    createdBy?: string | null;
  },
): Promise<RunnableAutomation> {
  const [row] = await db
    .insert(schema.automationTable)
    .values({
      ...values,
      trigger: { kind: values.kind } as never,
    })
    .returning();
  if (!row) throw new Error("Failed to save automation");
  return row;
}

// What subscribers receive: publishEvent adds the initiator and the
// automation chain from the event context, so the spy's arguments lack them.
const delivered: { type: string; data: Record<string, unknown> }[] = [];
for (const type of [
  "task.status_changed",
  "task-relation.refresh",
  "task.label_assigned",
  "task.priority_changed",
  "task.assignee_changed",
  "comment.created",
]) {
  void subscribeToEvent<Record<string, unknown>>(type, async (data) => {
    delivered.push({ type, data });
  });
}

function eventsOfType(type: string) {
  return delivered
    .filter((event) => event.type === type)
    .map((event) => event.data);
}

beforeEach(async () => {
  await resetTestDatabase();
  published.mockClear();
  delivered.length = 0;
});

describe("runAutomation", () => {
  it("runs every step through the normal controllers and logs the run", async () => {
    const { user, project, columns, task, label } = await seed("admin");
    const automation = await saveAutomation({
      projectId: project.id,
      name: "Ship",
      kind: "manual_card",
      conditions: [],
      actions: [
        { type: "move_to_column", columnId: columns.done.id },
        { type: "add_label", labelId: label.id },
        { type: "set_priority", priority: "urgent" },
        { type: "set_assignee", assignee: { kind: "actor" } },
        { type: "add_comment", template: "Shipped by {{actor.name}}" },
      ],
      createdBy: user.id,
    });

    const summary = await runAutomation(automation, {
      task: { id: task.id },
      actor: { kind: "member", userId: user.id },
    });

    expect(summary).toMatchObject({ status: "succeeded", error: null });
    expect(summary.stepResults.map((step) => step.status)).toEqual([
      "succeeded",
      "succeeded",
      "succeeded",
      "succeeded",
      "succeeded",
    ]);

    const updated = await db.query.taskTable.findFirst({
      where: eq(schema.taskTable.id, task.id),
    });
    expect(updated).toMatchObject({
      status: "done",
      columnId: columns.done.id,
      priority: "urgent",
      userId: user.id,
    });

    // Every event carries the chain the WS-4 loop guard reads.
    const chain = { automationChain: [automation.id] };
    expect(eventsOfType("task.status_changed")).toEqual([
      expect.objectContaining({
        taskId: task.id,
        oldStatus: "to-do",
        newStatus: "done",
        ...chain,
      }),
    ]);
    expect(eventsOfType("task.label_assigned")).toEqual([
      expect.objectContaining({ taskId: task.id, ...chain }),
    ]);
    expect(eventsOfType("task.priority_changed")).toEqual([
      expect.objectContaining({ newPriority: "urgent", ...chain }),
    ]);
    expect(eventsOfType("task.assignee_changed")).toEqual([
      expect.objectContaining({ newAssigneeId: user.id, ...chain }),
    ]);
    expect(eventsOfType("comment.created")).toEqual([
      expect.objectContaining({ content: "Shipped by Ada", ...chain }),
    ]);
    // Live updates must reach the clicker too: their client changed nothing.
    expect(delivered).toHaveLength(published.mock.calls.length);
    expect(
      delivered.every(
        ({ data }) => data.initiatorId === `automation:${automation.id}`,
      ),
    ).toBe(true);

    const [run] = await db.select().from(schema.automationRunTable);
    expect(run).toMatchObject({
      id: summary.runId,
      automationId: automation.id,
      taskId: task.id,
      triggeredByUserId: user.id,
      status: "succeeded",
      taskCount: null,
    });
    expect(run?.stepResults).toHaveLength(5);

    // Activity credits the rule.
    await vi.waitFor(async () => {
      const activities = await db
        .select()
        .from(schema.activityTable)
        .where(eq(schema.activityTable.taskId, task.id));
      const types = activities.map((activity) => activity.type);
      expect(types).toEqual(
        expect.arrayContaining([
          "status_changed",
          "priority_changed",
          "assignee_changed",
          "comment",
        ]),
      );
      for (const activity of activities)
        expect(activity.eventData).toMatchObject({
          automation: { id: automation.id, name: "Ship" },
        });
    });
  });

  it("refuses a member who lacks a step's permission and changes nothing", async () => {
    const { user, project, task } = await seed("member");
    const automation = await saveAutomation({
      projectId: project.id,
      name: "Escalate",
      kind: "manual_card",
      conditions: [],
      actions: [
        { type: "set_priority", priority: "urgent" },
        // Members lack task:assign.
        { type: "unassign" },
      ],
    });

    const summary = await runAutomation(automation, {
      task: { id: task.id },
      actor: { kind: "member", userId: user.id },
    });

    expect(summary.status).toBe("failed");
    expect(summary.stepResults).toEqual([
      expect.objectContaining({ index: 1, type: "unassign", status: "failed" }),
    ]);
    expect(published).not.toHaveBeenCalled();
  });

  it("stops at the first failing step", async () => {
    const { user, workspace, project, task } = await seed("admin");
    const { columns: elsewhere } = await createProjectFixture({
      workspaceId: workspace.id,
    });
    const automation = await saveAutomation({
      projectId: project.id,
      name: "Move",
      kind: "manual_card",
      conditions: [],
      actions: [
        { type: "set_priority", priority: "high" },
        // A column from another project is refused by the executor.
        { type: "move_to_column", columnId: elsewhere.done.id },
        { type: "set_priority", priority: "low" },
      ],
    });

    const summary = await runAutomation(automation, {
      task: { id: task.id },
      actor: { kind: "member", userId: user.id },
    });

    expect(summary).toMatchObject({
      status: "failed",
      error: "Column not found",
    });
    expect(summary.stepResults.map((step) => step.status)).toEqual([
      "succeeded",
      "failed",
    ]);
    const updated = await db.query.taskTable.findFirst({
      where: eq(schema.taskTable.id, task.id),
    });
    expect(updated).toMatchObject({ priority: "high", status: "to-do" });
  });

  it("refuses an unsupported step before changing anything", async () => {
    const { user, project, task } = await seed("admin");
    const automation = await saveAutomation({
      projectId: project.id,
      name: "Notify",
      kind: "manual_card",
      conditions: [],
      actions: [
        { type: "set_priority", priority: "high" },
        // Every known action has an executor; a stored row can still name
        // one this version does not know.
        { type: "send_fax" } as never,
      ],
    });

    const summary = await runAutomation(automation, {
      task: { id: task.id },
      actor: { kind: "member", userId: user.id },
    });

    expect(summary.stepResults).toEqual([
      expect.objectContaining({ index: 1, status: "failed" }),
    ]);
    expect(published).not.toHaveBeenCalled();
  });

  it("runs an event rule as the triggering member, credited to the rule", async () => {
    const { user, project, task } = await seed();
    const automation = await saveAutomation({
      projectId: project.id,
      name: "Escalate",
      kind: "event",
      conditions: [],
      actions: [{ type: "set_priority", priority: "urgent" }],
    });

    const summary = await runAutomation(automation, {
      task: { id: task.id },
      actor: { kind: "system", triggeredByUserId: user.id },
      trigger: { event: "task.status_changed" },
    });

    expect(summary.status).toBe("succeeded");
    expect(eventsOfType("task.priority_changed")).toEqual([
      expect.objectContaining({
        userId: user.id,
        automationChain: [automation.id],
      }),
    ]);
  });

  it("fails a due rule whose author left the workspace", async () => {
    const { user, workspace, project, task } = await seed();
    const automation = await saveAutomation({
      projectId: project.id,
      name: "Remind",
      kind: "due_relative",
      conditions: [],
      actions: [{ type: "set_priority", priority: "urgent" }],
      createdBy: user.id,
    });
    await db
      .delete(schema.workspaceUserTable)
      .where(eq(schema.workspaceUserTable.workspaceId, workspace.id));

    const summary = await runAutomation(automation, {
      task: { id: task.id },
      actor: { kind: "system", triggeredByUserId: null },
    });

    expect(summary).toMatchObject({
      status: "failed",
      error: "The rule's author is no longer a member of this project",
    });
    expect(published).not.toHaveBeenCalled();
  });

  it("refuses to create a linked task in a project the actor cannot see", async () => {
    const { user, workspace, project, task } = await seed("member");
    const { project: hidden } = await createProjectFixture({
      workspaceId: workspace.id,
    });
    await restrictToProjects(workspace.id, user.id, [project.id]);
    const automation = await saveAutomation({
      projectId: project.id,
      name: "Follow up",
      kind: "manual_card",
      conditions: [],
      actions: [
        {
          type: "create_linked_task",
          titleTemplate: "Follow up",
          relationType: "related",
          targetProjectId: hidden.id,
        },
      ],
    });

    const summary = await runAutomation(automation, {
      task: { id: task.id },
      actor: { kind: "member", userId: user.id },
    });

    expect(summary).toMatchObject({
      status: "failed",
      error: "Project not found",
    });
    expect(
      await db.query.taskTable.findMany({
        where: eq(schema.taskTable.projectId, hidden.id),
      }),
    ).toEqual([]);
  });

  it("fails system runs for a member who lost access to the project", async () => {
    const { user, workspace, project, task } = await seed("member");
    const { project: other } = await createProjectFixture({
      workspaceId: workspace.id,
    });
    await restrictToProjects(workspace.id, user.id, [other.id]);
    const due = await saveAutomation({
      projectId: project.id,
      name: "Remind",
      kind: "due_relative",
      conditions: [],
      actions: [{ type: "set_priority", priority: "urgent" }],
      createdBy: user.id,
    });
    const event = await saveAutomation({
      projectId: project.id,
      name: "Escalate",
      kind: "event",
      conditions: [],
      actions: [{ type: "set_priority", priority: "urgent" }],
    });

    await expect(
      runAutomation(due, {
        task: { id: task.id },
        actor: { kind: "system", triggeredByUserId: null },
      }),
    ).resolves.toMatchObject({
      status: "failed",
      error: "The rule's author is no longer a member of this project",
    });
    await expect(
      runAutomation(event, {
        task: { id: task.id },
        actor: { kind: "system", triggeredByUserId: user.id },
      }),
    ).resolves.toMatchObject({
      status: "failed",
      error: "The member who triggered this can no longer access the project",
    });
    expect(published).not.toHaveBeenCalled();
  });

  it("ignores task ids from another project", async () => {
    const { user, workspace, project } = await seed("admin");
    const { project: other, columns } = await createProjectFixture({
      workspaceId: workspace.id,
    });
    const [foreign] = await db
      .insert(schema.taskTable)
      .values({
        projectId: other.id,
        title: "Not yours",
        status: "to-do",
        columnId: columns.todo.id,
        number: 1,
      })
      .returning();
    const automation = await saveAutomation({
      projectId: project.id,
      name: "Bump",
      kind: "manual_card",
      conditions: [],
      actions: [{ type: "set_priority", priority: "urgent" }],
    });

    const summary = await runAutomation(automation, {
      task: { id: foreign?.id ?? "" },
      actor: { kind: "member", userId: user.id },
    });

    expect(summary).toMatchObject({
      status: "failed",
      error: "Task not found",
    });
    const untouched = await db.query.taskTable.findFirst({
      where: eq(schema.taskTable.id, foreign?.id ?? ""),
    });
    expect(untouched?.priority).not.toBe("urgent");
  });

  it("stops a real nested loop started from a published event", async () => {
    const { user, project, task } = await seed();
    const automation = await saveAutomation({
      projectId: project.id,
      name: "Ping",
      kind: "event",
      conditions: [],
      actions: [{ type: "set_priority", priority: "urgent" }],
    });
    const nested: Promise<unknown>[] = [];
    // The event bus has no unsubscribe, so later tests switch this off.
    let active = true;
    await subscribeToEvent<{ taskId: string; automationChain?: string[] }>(
      "task.priority_changed",
      async (data) => {
        if (!active || data.taskId !== task.id) return;
        // Like WS-4: the run starts from the payload, after a hop.
        await new Promise((resolve) => setImmediate(resolve));
        nested.push(
          runAutomation(automation, {
            task: { id: data.taskId },
            actor: { kind: "system", triggeredByUserId: user.id },
            trigger: {
              event: "task.priority_changed",
              automationChain: data.automationChain,
            },
          }),
        );
      },
    );

    await runAutomation(automation, {
      task: { id: task.id },
      actor: { kind: "system", triggeredByUserId: user.id },
    });
    await vi.waitFor(() => expect(nested).toHaveLength(1));
    await expect(nested[0]).resolves.toMatchObject({ status: "loop_stopped" });

    active = false;
    const runs = await db.select().from(schema.automationRunTable);
    expect(runs.map((run) => run.status).sort()).toEqual([
      "loop_stopped",
      "succeeded",
    ]);
  });

  it("logs loop_stopped when the rule is already in the chain", async () => {
    const { user, project, task } = await seed();
    const automation = await saveAutomation({
      projectId: project.id,
      name: "Echo",
      kind: "event",
      conditions: [],
      actions: [{ type: "set_priority", priority: "high" }],
    });
    const store = {
      initiatorId: `automation:${automation.id}`,
      automation: { id: automation.id, name: "Echo", chain: [automation.id] },
    };

    const summary = await eventContext.run(store, () =>
      runAutomation(automation, {
        task: { id: task.id },
        actor: { kind: "system", triggeredByUserId: user.id },
        trigger: { event: "task.priority_changed" },
      }),
    );

    expect(summary.status).toBe("loop_stopped");
    expect(published).not.toHaveBeenCalled();
    const [run] = await db.select().from(schema.automationRunTable);
    expect(run).toMatchObject({
      status: "loop_stopped",
      triggerEvent: "task.priority_changed",
    });
  });

  it("runs a board button on the matching tasks and counts them", async () => {
    const { user, project, columns, task } = await seed("admin");
    const [other] = await db
      .insert(schema.taskTable)
      .values({
        projectId: project.id,
        title: "Already done",
        status: "done",
        columnId: columns.done.id,
        number: 2,
      })
      .returning();
    const automation = await saveAutomation({
      projectId: project.id,
      name: "Bump open work",
      kind: "manual_board",
      conditions: [{ type: "column_is_final", value: false }],
      actions: [{ type: "set_priority", priority: "high" }],
    });

    const summary = await runAutomation(automation, {
      taskIds: [task.id, other?.id ?? ""],
      actor: { kind: "member", userId: user.id },
    });

    expect(summary).toMatchObject({ status: "succeeded", taskCount: 1 });
    expect(eventsOfType("task.priority_changed")).toEqual([
      expect.objectContaining({ taskId: task.id }),
    ]);
    const [run] = await db.select().from(schema.automationRunTable);
    expect(run).toMatchObject({ taskId: null, taskCount: 1 });
  });
});
