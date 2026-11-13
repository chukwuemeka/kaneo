import { asc, eq, inArray } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import db, { getDatabase, schema } from "../../apps/api/src/database";
import { publishEvent } from "../../apps/api/src/events";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";
import { projectAccessApi } from "./helpers/project-access/project-access-api";

// Record events while still delivering them.
vi.mock("../../apps/api/src/events", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../../apps/api/src/events")>();
  return { ...actual, publishEvent: vi.fn(actual.publishEvent) };
});
const published = vi.mocked(publishEvent);

beforeEach(async () => {
  await resetTestDatabase();
  vi.restoreAllMocks();
  published.mockClear();
});

async function titlesInOrder(columnId: string) {
  const rows = await db
    .select({ title: schema.taskTable.title })
    .from(schema.taskTable)
    .where(eq(schema.taskTable.columnId, columnId))
    .orderBy(asc(schema.taskTable.position));
  return rows.map((row) => row.title);
}

async function labelTasks(workspaceId: string, taskIds: string[]) {
  const [label] = await db
    .insert(schema.labelTable)
    .values({ name: "focus", color: "#ff0000", workspaceId })
    .returning();
  await db.insert(schema.labelTable).values(
    taskIds.map((taskId) => ({
      name: "focus",
      color: "#ff0000",
      workspaceId,
      taskId,
    })),
  );
  if (!label) throw new Error("Failed to seed label");
  return label;
}

const api = (path: string, init?: { method?: string; body?: unknown }) =>
  projectAccessApi()(`/automation${path}`, init);

async function seed(role = "owner") {
  const { user, workspace } = await createWorkspaceMember({ role });
  const { project, columns } = await createProjectFixture({
    workspaceId: workspace.id,
  });
  if (!project) throw new Error("Failed to seed project");
  mockAuthenticatedSession(user);
  return { user, workspace, project, columns };
}

async function addTasks(
  projectId: string,
  columnId: string,
  count: number,
  values: (
    i: number,
  ) => Partial<typeof schema.taskTable.$inferInsert> = () => ({}),
) {
  return db
    .insert(schema.taskTable)
    .values(
      Array.from({ length: count }, (_, i) => ({
        projectId,
        title: `Task ${i}`,
        status: "to-do",
        columnId,
        number: i + 1,
        position: i,
        ...values(i),
      })),
    )
    .returning();
}

async function saveButton(
  projectId: string,
  kind: "manual_card" | "manual_board",
  actions: unknown[],
) {
  const [row] = await db
    .insert(schema.automationTable)
    .values({
      projectId,
      name: "Button",
      kind,
      trigger: { kind } as never,
      conditions: [],
      actions: actions as never,
    })
    .returning();
  if (!row) throw new Error("Failed to save automation");
  return row;
}

const run = (id: string, body: unknown) =>
  api(`/${id}/run`, { method: "POST", body });

describe("POST /automation/{id}/run", () => {
  it("denies a viewer a button with update steps", async () => {
    const { project, columns } = await seed("viewer");
    const [task] = await addTasks(project.id, columns.todo.id, 1);
    const button = await saveButton(project.id, "manual_card", [
      { type: "set_priority", priority: "urgent" },
    ]);

    const response = await run(button.id, { taskId: task?.id });

    expect(response.status).toBe(403);
    const [after] = await db
      .select({ priority: schema.taskTable.priority })
      .from(schema.taskTable)
      .where(eq(schema.taskTable.id, task!.id));
    expect(after?.priority).toBe("low");
  });

  it("runs a card button and returns the run summary", async () => {
    const { project, columns } = await seed();
    const [task] = await addTasks(project.id, columns.todo.id, 1);
    const button = await saveButton(project.id, "manual_card", [
      { type: "set_priority", priority: "urgent" },
    ]);

    const response = await run(button.id, { taskId: task?.id });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      status: "succeeded",
      taskCount: 1,
    });
  });

  it("runs 500 tasks in one transaction and rejects 501", async () => {
    const { project, columns } = await seed();
    const tasks = await addTasks(project.id, columns.todo.id, 501);
    const button = await saveButton(project.id, "manual_board", [
      { type: "set_priority", priority: "high" },
    ]);
    const ids = tasks.map((task) => task.id);

    const tooMany = await run(button.id, { taskIds: ids });
    expect(tooMany.status).toBe(400);

    // `db` is a proxy over the lazily created instance; spy on the instance.
    const transaction = vi.spyOn(getDatabase(), "transaction");
    const response = await run(button.id, { taskIds: ids.slice(0, 500) });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      status: "succeeded",
      taskCount: 500,
    });
    expect(transaction).toHaveBeenCalledTimes(1);
    const updated = await db
      .select({ id: schema.taskTable.id })
      .from(schema.taskTable)
      .where(inArray(schema.taskTable.id, ids.slice(0, 500)));
    expect(updated).toHaveLength(500);
    const high = await db
      .select({ id: schema.taskTable.id })
      .from(schema.taskTable)
      .where(eq(schema.taskTable.priority, "high"));
    expect(high).toHaveLength(500);
  });

  it("rejects task IDs from another project", async () => {
    const { workspace, project, columns } = await seed();
    const other = await createProjectFixture({ workspaceId: workspace.id });
    if (!other.project) throw new Error("Failed to seed project");
    const [foreign] = await addTasks(
      other.project.id,
      other.columns.todo.id,
      1,
    );
    const card = await saveButton(project.id, "manual_card", [
      { type: "unassign" },
    ]);
    const board = await saveButton(project.id, "manual_board", [
      { type: "unassign" },
    ]);
    const [own] = await addTasks(project.id, columns.todo.id, 1);

    expect((await run(card.id, { taskId: foreign?.id })).status).toBe(400);
    expect(
      (await run(board.id, { taskIds: [own?.id, foreign?.id] })).status,
    ).toBe(400);
    expect(
      (await run(board.id, { filter: { columnId: other.columns.todo.id } }))
        .status,
    ).toBe(400);
  });

  it("sorts a column by due date with empty dates last", async () => {
    const { project, columns } = await seed();
    const due = [
      null,
      new Date("2026-12-01T00:00:00.000Z"),
      new Date("2026-11-12T00:00:00.000Z"),
      new Date("2026-11-20T00:00:00.000Z"),
    ];
    await addTasks(project.id, columns.todo.id, due.length, (i) => ({
      title: `Task ${i}`,
      dueDate: due[i],
    }));
    const button = await saveButton(project.id, "manual_board", [
      {
        type: "sort_column",
        columnId: columns.todo.id,
        by: "due_date",
        direction: "asc",
      },
    ]);

    const response = await run(button.id, {});

    expect(response.status).toBe(200);
    const ordered = await db
      .select({ title: schema.taskTable.title })
      .from(schema.taskTable)
      .where(eq(schema.taskTable.columnId, columns.todo.id))
      .orderBy(asc(schema.taskTable.position));
    expect(ordered.map((task) => task.title)).toEqual([
      "Task 2",
      "Task 3",
      "Task 1",
      "Task 0",
    ]);
  });
  it("sorts after every task's steps when a step runs per task", async () => {
    const { workspace, project, columns } = await seed();
    const due = ["2026-12-01", "2026-11-20", "2026-11-25", "2026-12-05"];
    const tasks = await addTasks(project.id, columns.todo.id, 4, (i) => ({
      dueDate: new Date(`${due[i]}T00:00:00.000Z`),
    }));
    // Tasks 0 and 3 carry the label; only they match the filter.
    const label = await labelTasks(workspace.id, [tasks[0]!.id, tasks[3]!.id]);
    const button = await saveButton(project.id, "manual_board", [
      {
        type: "set_due_date",
        due: { mode: "absolute", date: "2026-11-10T00:00:00.000Z" },
      },
      {
        type: "sort_column",
        columnId: columns.todo.id,
        by: "due_date",
        direction: "asc",
      },
    ]);

    const response = await run(button.id, { filter: { labelId: label.id } });

    expect(response.status).toBe(200);
    // set_due_date is not batchable, so this ran task by task.
    expect(await response.json()).toMatchObject({
      status: "succeeded",
      taskCount: 2,
    });
    expect(await titlesInOrder(columns.todo.id)).toEqual([
      "Task 0",
      "Task 3",
      "Task 1",
      "Task 2",
    ]);
  });

  it("runs only on the filtered assignee's tasks", async () => {
    const { user, project, columns } = await seed();
    await addTasks(project.id, columns.todo.id, 3, (i) => ({
      userId: i === 1 ? user.id : null,
    }));
    const button = await saveButton(project.id, "manual_board", [
      { type: "set_priority", priority: "urgent" },
    ]);

    const response = await run(button.id, {
      filter: { assigneeId: user.id },
    });

    expect(await response.json()).toMatchObject({ taskCount: 1 });
    const urgent = await db
      .select({ title: schema.taskTable.title })
      .from(schema.taskTable)
      .where(eq(schema.taskTable.priority, "urgent"));
    expect(urgent.map((t) => t.title)).toEqual(["Task 1"]);
  });

  it("sorts by a number custom field", async () => {
    const { project, columns } = await seed();
    const [field] = await db
      .insert(schema.customFieldDefinitionTable)
      .values({ projectId: project.id, name: "Points", type: "number" })
      .returning();
    const tasks = await addTasks(project.id, columns.todo.id, 3);
    const points = ["8", null, "3"];
    await db
      .insert(schema.customFieldValueTable)
      .values(
        tasks.flatMap((task, i) =>
          points[i] === null
            ? []
            : [{ taskId: task.id, fieldId: field!.id, value: points[i] }],
        ),
      );
    const button = await saveButton(project.id, "manual_board", [
      {
        type: "sort_column",
        columnId: columns.todo.id,
        by: "custom_field",
        fieldId: field!.id,
        direction: "asc",
      },
    ]);

    expect((await run(button.id, {})).status).toBe(200);
    expect(await titlesInOrder(columns.todo.id)).toEqual([
      "Task 2",
      "Task 0",
      "Task 1",
    ]);
  });

  it("sends one batched WebSocket update for a board run", async () => {
    const { project, columns } = await seed();
    const tasks = await addTasks(project.id, columns.todo.id, 3);
    const button = await saveButton(project.id, "manual_board", [
      { type: "set_priority", priority: "high" },
    ]);

    await run(button.id, {});

    const batches = published.mock.calls.filter(
      ([type]) => type === "tasks.batch_updated",
    );
    expect(batches).toHaveLength(1);
    expect((batches[0]![1] as { taskIds: string[] }).taskIds.sort()).toEqual(
      tasks.map((t) => t.id).sort(),
    );
    // Per-task events still fire, for activity and notifications.
    const perTask = published.mock.calls.filter(
      ([type]) => type === "task.priority_changed",
    );
    expect(perTask).toHaveLength(3);
  });

  it("skips a sort when no task matches the conditions", async () => {
    const { project, columns } = await seed();
    await addTasks(project.id, columns.todo.id, 2, (i) => ({
      position: 1 - i,
    }));
    const [row] = await db
      .insert(schema.automationTable)
      .values({
        projectId: project.id,
        name: "Sort urgent",
        kind: "manual_board",
        trigger: { kind: "manual_board" } as never,
        conditions: [{ type: "priority_is", priorities: ["urgent"] }] as never,
        actions: [
          {
            type: "sort_column",
            columnId: columns.todo.id,
            by: "created_at",
            direction: "asc",
          },
        ] as never,
      })
      .returning();

    const response = await run(row!.id, {});

    expect(await response.json()).toMatchObject({ status: "skipped" });
    expect(await titlesInOrder(columns.todo.id)).toEqual(["Task 1", "Task 0"]);
  });

  it("rate limits board runs per project", async () => {
    const { project, columns } = await seed();
    await addTasks(project.id, columns.todo.id, 1);
    const button = await saveButton(project.id, "manual_board", [
      { type: "set_priority", priority: "high" },
    ]);

    for (let i = 0; i < 10; i += 1)
      expect((await run(button.id, {})).status).toBe(200);
    const limited = await run(button.id, {});

    expect(limited.status).toBe(429);
  });
});

describe("GET /automation/project/{projectId}/button-states", () => {
  it("disables a button with an unsupported action", async () => {
    const { project } = await seed();
    const supported = await saveButton(project.id, "manual_card", [
      { type: "unassign" },
    ]);
    const unsupported = await saveButton(project.id, "manual_card", [
      { type: "unassign" },
      // Every known action has an executor; a stored row can still name one
      // this version does not know.
      { type: "send_fax" },
    ]);

    const response = await api(`/project/${project.id}/button-states`);

    expect(response.status).toBe(200);
    const states = (await response.json()) as {
      automationId: string;
      canRun: boolean;
      reason: string | null;
    }[];
    expect(states).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ automationId: supported.id, canRun: true }),
        expect.objectContaining({
          automationId: unsupported.id,
          canRun: false,
          reason: "unsupported",
        }),
      ]),
    );
  });

  it("disables update buttons for a viewer", async () => {
    const { project } = await seed("viewer");
    const button = await saveButton(project.id, "manual_card", [
      { type: "unassign" },
    ]);

    const states = (await (
      await api(`/project/${project.id}/button-states`)
    ).json()) as { automationId: string; reason: string | null }[];

    expect(states).toEqual([
      expect.objectContaining({
        automationId: button.id,
        canRun: false,
        reason: "permission",
      }),
    ]);
  });
});
