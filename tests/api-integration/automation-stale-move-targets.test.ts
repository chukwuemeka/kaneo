import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vite-plus/test";
import deleteColumn from "../../apps/api/src/column/controllers/delete-column";
import db, { schema } from "../../apps/api/src/database";
import deleteProject from "../../apps/api/src/project/controllers/delete-project";
import moveProject from "../../apps/api/src/project/controllers/move-project";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";

beforeEach(resetTestDatabase);

async function seed() {
  const owner = await createWorkspaceMember({ role: "owner" });
  const workspaceId = owner.workspace.id;
  const source = await createProjectFixture({ workspaceId });
  const target = await createProjectFixture({ workspaceId });
  const other = await createProjectFixture({ workspaceId });
  mockAuthenticatedSession(owner.user);
  return { owner, workspaceId, source, target, other };
}

async function insertAutomation(
  projectId: string,
  action: Record<string, unknown>,
) {
  const [row] = await db
    .insert(schema.automationTable)
    .values({
      projectId,
      name: "Rule",
      kind: "manual_card",
      trigger: { kind: "manual_card" },
      actions: [action] as never,
    })
    .returning();
  if (!row) throw new Error("automation not inserted");
  return row.id;
}

async function enabledOf(id: string) {
  const row = await db.query.automationTable.findFirst({
    where: eq(schema.automationTable.id, id),
  });
  return row?.enabled;
}

const moveAction = (targetProjectId: string, targetColumnId?: string) => ({
  type: "move_to_project",
  targetProjectId,
  ...(targetColumnId ? { targetColumnId } : {}),
});

const linkedAction = (targetProjectId: string) => ({
  type: "create_linked_task",
  titleTemplate: "Follow up",
  relationType: "related",
  targetProjectId,
});

describe("deleting a column", () => {
  it("disables move rules in other projects that target it", async () => {
    const { source, target } = await seed();
    const column = target.columns.done;
    const stale = await insertAutomation(
      source.project.id,
      moveAction(target.project.id, column.id),
    );
    const unrelated = await insertAutomation(
      source.project.id,
      moveAction(target.project.id, target.columns.todo.id),
    );

    await deleteColumn(column.id);

    expect(await enabledOf(stale)).toBe(false);
    expect(await enabledOf(unrelated)).toBe(true);
  });

  it("leaves rules alone when an unrelated column is deleted", async () => {
    const { source, target, other } = await seed();
    const rule = await insertAutomation(
      source.project.id,
      moveAction(target.project.id, target.columns.done.id),
    );

    await deleteColumn(other.columns.done.id);

    expect(await enabledOf(rule)).toBe(true);
  });
});

describe("deleting a project", () => {
  it("disables move and linked-task rules in other projects", async () => {
    const { source, target, other } = await seed();
    const move = await insertAutomation(
      source.project.id,
      moveAction(target.project.id),
    );
    const linked = await insertAutomation(
      other.project.id,
      linkedAction(target.project.id),
    );
    const unrelated = await insertAutomation(
      source.project.id,
      moveAction(other.project.id),
    );

    await deleteProject(target.project.id, target.project.workspaceId);

    expect(await enabledOf(move)).toBe(false);
    expect(await enabledOf(linked)).toBe(false);
    expect(await enabledOf(unrelated)).toBe(true);
  });

  it("leaves rules alone when an unrelated project is deleted", async () => {
    const { source, target, other } = await seed();
    const rule = await insertAutomation(
      source.project.id,
      moveAction(target.project.id),
    );

    await deleteProject(other.project.id, other.project.workspaceId);

    expect(await enabledOf(rule)).toBe(true);
  });
});

describe("moving a project to another workspace", () => {
  it("disables rules in the old workspace that target it", async () => {
    const { owner, source, target, other } = await seed();
    const [workspace] = await db
      .insert(schema.workspaceTable)
      .values({
        id: `workspace-${randomUUID()}`,
        createdAt: new Date(),
        name: "Destination",
        slug: `workspace-${randomUUID()}`,
      })
      .returning();
    if (!workspace) throw new Error("workspace not inserted");
    const move = await insertAutomation(
      source.project.id,
      moveAction(target.project.id),
    );
    const linked = await insertAutomation(
      other.project.id,
      linkedAction(target.project.id),
    );
    const unrelated = await insertAutomation(
      source.project.id,
      moveAction(other.project.id),
    );

    await moveProject(
      target.project.id,
      owner.workspace.id,
      workspace.id,
      owner.user.id,
    );

    expect(await enabledOf(move)).toBe(false);
    expect(await enabledOf(linked)).toBe(false);
    expect(await enabledOf(unrelated)).toBe(true);
  });
});
