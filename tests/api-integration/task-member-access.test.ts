import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import { publishEvent } from "../../apps/api/src/events";
import updateMemberProjectAccess from "../../apps/api/src/workspace/controllers/update-member-project-access";
import { handleMemberRemoved } from "../../apps/api/src/workspace-members/handle-member-removed";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import { addWorkspaceMember } from "./helpers/project-access/add-workspace-member";
import { createRestrictedWorkspace } from "./helpers/project-access/create-restricted-workspace";
import { projectAccessApi } from "./helpers/project-access/project-access-api";

vi.mock("../../apps/api/src/events", async (original) => ({
  ...(await original<object>()),
  publishEvent: vi.fn(async () => undefined),
}));

beforeEach(async () => {
  await resetTestDatabase();
  vi.clearAllMocks();
});

async function memberIdsOf(taskId: string) {
  const rows = await db
    .select({ userId: schema.taskMemberTable.userId })
    .from(schema.taskMemberTable)
    .where(eq(schema.taskMemberTable.taskId, taskId));
  return rows.map((row) => row.userId).sort();
}

describe("task members follow project access", () => {
  it("drops memberships in projects the member loses, and only those", async () => {
    const ctx = await createRestrictedWorkspace();
    const member = await addWorkspaceMember(ctx.workspace.id);
    await db.insert(schema.taskMemberTable).values([
      { taskId: ctx.alphaTask.id, userId: member.id },
      { taskId: ctx.betaTask.id, userId: member.id },
      { taskId: ctx.alphaTask.id, userId: ctx.owner.id },
    ]);

    await updateMemberProjectAccess({
      workspaceId: ctx.workspace.id,
      actorId: ctx.owner.id,
      userId: member.id,
      projectAccess: "selected",
      projectIds: [ctx.beta.id],
    });

    expect(await memberIdsOf(ctx.alphaTask.id)).toEqual([ctx.owner.id]);
    expect(await memberIdsOf(ctx.betaTask.id)).toEqual([member.id]);
    expect(publishEvent).toHaveBeenCalledWith("task.bulk_unassigned", {
      projectId: ctx.alpha.id,
      userId: ctx.owner.id,
    });
  });

  it("drops every membership when the user leaves the workspace", async () => {
    const ctx = await createRestrictedWorkspace();
    const member = await addWorkspaceMember(ctx.workspace.id);
    await db.insert(schema.taskMemberTable).values([
      { taskId: ctx.alphaTask.id, userId: member.id },
      { taskId: ctx.betaTask.id, userId: member.id },
      { taskId: ctx.betaTask.id, userId: ctx.owner.id },
    ]);
    await db
      .delete(schema.workspaceUserTable)
      .where(eq(schema.workspaceUserTable.userId, member.id));

    await handleMemberRemoved({
      workspaceId: ctx.workspace.id,
      userId: member.id,
      userRole: null,
    });

    expect(await memberIdsOf(ctx.alphaTask.id)).toEqual([]);
    expect(await memberIdsOf(ctx.betaTask.id)).toEqual([ctx.owner.id]);
    expect(publishEvent).toHaveBeenCalledWith(
      "task.bulk_unassigned",
      expect.objectContaining({ projectId: ctx.beta.id }),
    );
  });

  it("drops only members who can't open the project a task moves to", async () => {
    const ctx = await createRestrictedWorkspace();
    await db.insert(schema.taskMemberTable).values([
      { taskId: ctx.alphaTask.id, userId: ctx.restricted.id },
      { taskId: ctx.alphaTask.id, userId: ctx.owner.id },
    ]);
    mockAuthenticatedSession(ctx.owner);

    const moved = await projectAccessApi()(`/task/move/${ctx.alphaTask.id}`, {
      method: "PUT",
      body: { destinationProjectId: ctx.beta.id },
    });

    expect(moved.status).toBe(200);
    expect(await memberIdsOf(ctx.alphaTask.id)).toEqual([ctx.owner.id]);
  });
});
