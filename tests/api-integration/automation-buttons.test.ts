import { asc, eq, inArray } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";
import { projectAccessApi } from "./helpers/project-access/project-access-api";

beforeEach(async () => {
  await resetTestDatabase();
  vi.restoreAllMocks();
});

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

    const transaction = vi.spyOn(db, "transaction");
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
});

describe("GET /automation/project/{projectId}/button-states", () => {
  it("disables a button with an unsupported action", async () => {
    const { project } = await seed();
    const supported = await saveButton(project.id, "manual_card", [
      { type: "unassign" },
    ]);
    const unsupported = await saveButton(project.id, "manual_card", [
      { type: "unassign" },
      { type: "call_webhook", url: "https://example.test/hook" },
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
