import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";
import { addWorkspaceMember } from "./helpers/project-access/add-workspace-member";
import { projectAccessApi } from "./helpers/project-access/project-access-api";
import { restrictToProjects } from "./helpers/project-access/restrict-to-projects";

beforeEach(resetTestDatabase);

const api = (path: string, init?: { method?: string; body?: unknown }) =>
  projectAccessApi()(`/automation${path}`, init);

async function seed() {
  const { user, workspace } = await createWorkspaceMember({ role: "owner" });
  const source = await createProjectFixture({ workspaceId: workspace.id });
  const target = await createProjectFixture({ workspaceId: workspace.id });
  mockAuthenticatedSession(user);
  const [task] = await db
    .insert(schema.taskTable)
    .values({
      projectId: source.project.id,
      title: "Move me",
      status: source.columns.inProgress.slug,
      columnId: source.columns.inProgress.id,
      number: 1,
    })
    .returning();
  if (!task) throw new Error("Failed to seed task");
  // Give the target project an existing task so its next number is 2.
  await db.insert(schema.taskTable).values({
    projectId: target.project.id,
    title: "Existing",
    status: target.columns.todo.slug,
    columnId: target.columns.todo.id,
    number: 1,
  });
  await db
    .update(schema.projectTable)
    .set({ lastTaskNumber: 1 })
    .where(eq(schema.projectTable.id, target.project.id));
  return { user, workspace, source, target, task };
}

async function saveButton(projectId: string, action: Record<string, unknown>) {
  const [row] = await db
    .insert(schema.automationTable)
    .values({
      projectId,
      name: "Move",
      kind: "manual_card",
      trigger: { kind: "manual_card" } as never,
      conditions: [],
      actions: [{ type: "move_to_project", ...action }] as never,
    })
    .returning();
  if (!row) throw new Error("Failed to save automation");
  return row;
}

const run = (id: string, taskId: string) =>
  api(`/${id}/run`, { method: "POST", body: { taskId } });

const loadTask = async (id: string) =>
  (
    await db.select().from(schema.taskTable).where(eq(schema.taskTable.id, id))
  )[0];

const runsOf = (automationId: string) =>
  db
    .select()
    .from(schema.automationRunTable)
    .where(eq(schema.automationRunTable.automationId, automationId));

describe("move_to_project action", () => {
  it("moves the task with the next number and the chosen column", async () => {
    const { source, target, task } = await seed();
    const button = await saveButton(source.project.id, {
      targetProjectId: target.project.id,
      targetColumnId: target.columns.done.id,
    });

    const response = await run(button.id, task.id);

    expect(response.status).toBe(200);
    const after = await loadTask(task.id);
    expect(after).toMatchObject({
      projectId: target.project.id,
      number: 2,
      columnId: target.columns.done.id,
      status: target.columns.done.slug,
    });
    const [record] = await runsOf(button.id);
    expect(record?.status).toBe("succeeded");
    expect(record?.stepResults[0]).toMatchObject({
      type: "move_to_project",
      status: "succeeded",
    });
  });

  it("lands in the same-named column without a target column", async () => {
    const { source, target, task } = await seed();
    const button = await saveButton(source.project.id, {
      targetProjectId: target.project.id,
    });

    await run(button.id, task.id);

    expect((await loadTask(task.id))?.columnId).toBe(
      target.columns.inProgress.id,
    );
  });

  it("falls back to the first column when no column matches", async () => {
    const { source, target, task } = await seed();
    await db
      .update(schema.columnTable)
      .set({ slug: "renamed" })
      .where(eq(schema.columnTable.id, target.columns.inProgress.id));
    const button = await saveButton(source.project.id, {
      targetProjectId: target.project.id,
    });

    await run(button.id, task.id);

    expect((await loadTask(task.id))?.columnId).toBe(target.columns.todo.id);
  });

  it("unassigns an assignee who cannot access the target project", async () => {
    const { workspace, source, target, task } = await seed();
    const assignee = await addWorkspaceMember(workspace.id, "member");
    await restrictToProjects(workspace.id, assignee.id, [source.project.id]);
    await db
      .update(schema.taskTable)
      .set({ userId: assignee.id })
      .where(eq(schema.taskTable.id, task.id));
    const button = await saveButton(source.project.id, {
      targetProjectId: target.project.id,
    });

    const response = await run(button.id, task.id);

    expect(response.status).toBe(200);
    expect(await loadTask(task.id)).toMatchObject({
      projectId: target.project.id,
      userId: null,
    });
  });

  it("fails with a generic message when the target became hidden", async () => {
    const { workspace, source, target, task } = await seed();
    const button = await saveButton(source.project.id, {
      targetProjectId: target.project.id,
    });
    const member = await addWorkspaceMember(workspace.id, "member");
    await restrictToProjects(workspace.id, member.id, [source.project.id]);
    mockAuthenticatedSession(member);

    const response = await run(button.id, task.id);
    const body = await response.text();

    expect((await loadTask(task.id))?.projectId).toBe(source.project.id);
    expect(body).not.toContain("access");
    const [record] = await runsOf(button.id);
    expect(record?.status).toBe("failed");
    expect(record?.stepResults[0]).toMatchObject({
      status: "failed",
      error: "Project not found",
    });
    expect(JSON.stringify(record)).not.toContain("access");
  });
});
