import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vite-plus/test";
import {
  drainAutomationRuns,
  registerAutomationSubscriber,
} from "../../apps/api/src/automation/subscribe";
import db, { schema } from "../../apps/api/src/database";
import createTask from "../../apps/api/src/task/controllers/create-task";
import updateTaskStatus from "../../apps/api/src/task/controllers/update-task-status";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";
import { addWorkspaceMember } from "./helpers/project-access/add-workspace-member";
import { projectAccessApi } from "./helpers/project-access/project-access-api";
import { restrictToProjects } from "./helpers/project-access/restrict-to-projects";

registerAutomationSubscriber();
beforeEach(resetTestDatabase);

const api = (path: string, init?: { method?: string; body?: unknown }) =>
  projectAccessApi()(`/automation${path}`, init);

async function seed() {
  const owner = await createWorkspaceMember({ role: "owner" });
  const a = await createProjectFixture({ workspaceId: owner.workspace.id });
  const b = await createProjectFixture({ workspaceId: owner.workspace.id });
  mockAuthenticatedSession(owner.user);
  const [task] = await db
    .insert(schema.taskTable)
    .values({
      projectId: a.project.id,
      title: "Ship it",
      status: a.columns.todo.slug,
      columnId: a.columns.todo.id,
      number: 1,
    })
    .returning();
  if (!task) throw new Error("Failed to seed");
  await db
    .update(schema.projectTable)
    .set({ lastTaskNumber: 1 })
    .where(eq(schema.projectTable.id, a.project.id));
  return { owner, a, b, task };
}

const save = (projectId: string, body: Record<string, unknown>) =>
  api(`/project/${projectId}`, {
    method: "POST",
    body: { name: "Rule", ...body },
  });

const copyOnDone = (projectId: string, columnId?: string) => ({
  trigger: { kind: "event", event: "task.moved" },
  conditions: [{ type: "column_is_final", value: true }],
  actions: [{ type: "copy_to_project", projectId, columnId }],
});

const tasksIn = (projectId: string) =>
  db
    .select()
    .from(schema.taskTable)
    .where(eq(schema.taskTable.projectId, projectId));

const runsOf = (automationId: string) =>
  db
    .select()
    .from(schema.automationRunTable)
    .where(eq(schema.automationRunTable.automationId, automationId));

describe("copy_to_project action", () => {
  it("copies a task moved to Done into the chosen column, mapping fields", async () => {
    const { owner, a, b, task } = await seed();
    const [sourceField] = await db
      .insert(schema.customFieldDefinitionTable)
      .values({ projectId: a.project.id, name: "Estimate", type: "number" })
      .returning();
    const [targetField] = await db
      .insert(schema.customFieldDefinitionTable)
      .values({ projectId: b.project.id, name: "Estimate", type: "number" })
      .returning();
    await db
      .insert(schema.customFieldValueTable)
      .values({ taskId: task.id, fieldId: sourceField!.id, value: "8" });
    const response = await save(
      a.project.id,
      copyOnDone(b.project.id, b.columns.inReview.id),
    );
    expect(response.status).toBe(200);
    const rule = (await response.json()) as { id: string; name: string };

    await updateTaskStatus({
      id: task.id,
      status: a.columns.done.slug,
      currentUserId: owner.user.id,
    });
    await drainAutomationRuns();

    const [copy] = await tasksIn(b.project.id);
    expect(copy).toMatchObject({
      title: "Ship it",
      columnId: b.columns.inReview.id,
      status: b.columns.inReview.slug,
      createdBy: owner.user.id,
    });
    const values = await db
      .select()
      .from(schema.customFieldValueTable)
      .where(eq(schema.customFieldValueTable.taskId, copy!.id));
    expect(values).toMatchObject([{ fieldId: targetField!.id, value: "8" }]);
    expect((await runsOf(rule.id))[0]?.status).toBe("succeeded");

    const [activity] = await db
      .select()
      .from(schema.activityTable)
      .where(eq(schema.activityTable.taskId, copy!.id));
    expect(activity?.eventData).toMatchObject({
      automation: { id: rule.id, name: rule.name },
    });
  });

  it("rejects a destination in another workspace on save", async () => {
    const { a } = await seed();
    const other = await createWorkspaceMember();
    const foreign = await createProjectFixture({
      workspaceId: other.workspace.id,
    });
    mockAuthenticatedSession(
      (await db.query.userTable.findFirst({
        where: eq(
          schema.userTable.id,
          (await db.query.workspaceUserTable.findFirst({
            where: eq(
              schema.workspaceUserTable.workspaceId,
              a.project.workspaceId,
            ),
          }))!.userId,
        ),
      }))!,
    );
    const response = await save(a.project.id, copyOnDone(foreign.project.id));
    expect(response.status).toBe(400);
  });

  it("rejects a column of another project on save", async () => {
    const { a, b } = await seed();
    const response = await save(
      a.project.id,
      copyOnDone(b.project.id, a.columns.inReview.id),
    );
    expect(response.status).toBe(400);
  });

  it("fails the step when the acting member cannot access the destination", async () => {
    const { owner, a, b, task } = await seed();
    const member = await addWorkspaceMember(owner.workspace.id, "member");
    await restrictToProjects(owner.workspace.id, member.id, [a.project.id]);
    const response = await save(a.project.id, copyOnDone(b.project.id));
    expect(response.status).toBe(200);
    const rule = (await response.json()) as { id: string };

    await updateTaskStatus({
      id: task.id,
      status: a.columns.done.slug,
      currentUserId: member.id,
    });
    await drainAutomationRuns();

    expect(await tasksIn(b.project.id)).toHaveLength(0);
    expect((await runsOf(rule.id))[0]?.status).toBe("failed");
  });

  it("does not loop when the destination copies back", async () => {
    const { owner, a, b } = await seed();
    const onCreate = (projectId: string) => ({
      trigger: { kind: "event", event: "task.created" },
      actions: [{ type: "copy_to_project", projectId }],
    });
    const ruleA = await (
      await save(a.project.id, onCreate(b.project.id))
    ).json();
    const ruleB = await (
      await save(b.project.id, onCreate(a.project.id))
    ).json();

    await createTask({
      projectId: a.project.id,
      currentUserId: owner.user.id,
      title: "Ping",
      status: a.columns.todo.slug,
    });
    await drainAutomationRuns();
    await drainAutomationRuns();

    // Ping + the copy from B in A; the copy of Ping in B.
    expect(await tasksIn(a.project.id)).toHaveLength(3);
    expect(await tasksIn(b.project.id)).toHaveLength(1);
    const statuses = (await Promise.all([runsOf(ruleA.id), runsOf(ruleB.id)]))
      .flat()
      .map((run) => run.status);
    expect(statuses).toContain("loop_stopped");
  });
});
