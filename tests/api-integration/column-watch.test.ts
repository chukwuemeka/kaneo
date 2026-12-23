import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import updateMemberProjectAccess from "../../apps/api/src/workspace/controllers/update-member-project-access";
import { handleMemberRemoved } from "../../apps/api/src/workspace-members/handle-member-removed";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import { createRestrictedWorkspace } from "./helpers/project-access/create-restricted-workspace";
import { addWorkspaceMember } from "./helpers/project-access/add-workspace-member";
import { projectAccessApi } from "./helpers/project-access/project-access-api";

beforeEach(resetTestDatabase);

const firstColumnOf = async (projectId: string) => {
  const [column] = await db
    .select()
    .from(schema.columnTable)
    .where(eq(schema.columnTable.projectId, projectId));
  return column;
};

type BoardColumn = { columnId?: string; watching?: boolean };
const boardColumns = async (projectId: string, path = "/task/tasks/") => {
  const response = await projectAccessApi()(`${path}${projectId}`);
  expect(response.status).toBe(200);
  return ((await response.json()) as { data: { columns: BoardColumn[] } }).data
    .columns;
};

describe("watching a list", () => {
  it("watches, shows on the board for that user only, and is idempotent", async () => {
    const ctx = await createRestrictedWorkspace();
    const other = await addWorkspaceMember(ctx.workspace.id);
    const column = await firstColumnOf(ctx.alpha.id);
    const api = projectAccessApi();
    mockAuthenticatedSession(ctx.owner);

    for (let i = 0; i < 2; i++) {
      const response = await api(`/column/${column.id}/watch`, {
        method: "PUT",
      });
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ watching: true });
    }
    const rows = await db.select().from(schema.columnWatchTable);
    expect(rows).toHaveLength(1);

    const mine = await boardColumns(ctx.alpha.id);
    expect(mine.find((c) => c.columnId === column.id)?.watching).toBe(true);
    expect(
      mine.filter((c) => c.columnId !== column.id).every((c) => !c.watching),
    ).toBe(true);

    mockAuthenticatedSession(other);
    const theirs = await boardColumns(ctx.alpha.id);
    expect(theirs.find((c) => c.columnId === column.id)?.watching).toBe(false);
  });

  it("unwatches, also when not watching", async () => {
    const ctx = await createRestrictedWorkspace();
    const column = await firstColumnOf(ctx.alpha.id);
    const api = projectAccessApi();
    mockAuthenticatedSession(ctx.owner);
    await api(`/column/${column.id}/watch`, { method: "PUT" });

    for (let i = 0; i < 2; i++) {
      const response = await api(`/column/${column.id}/watch`, {
        method: "DELETE",
      });
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ watching: false });
    }
    expect(await db.select().from(schema.columnWatchTable)).toHaveLength(0);
  });

  it("refuses unknown columns and columns in projects the caller can't open", async () => {
    const ctx = await createRestrictedWorkspace();
    const hidden = await firstColumnOf(ctx.beta.id);
    const api = projectAccessApi();
    mockAuthenticatedSession(ctx.restricted);

    expect(
      (await api(`/column/${hidden.id}/watch`, { method: "PUT" })).status,
    ).toBe(403);
    expect(
      (await api("/column/does-not-exist/watch", { method: "PUT" })).status,
    ).toBe(404);
    expect(await db.select().from(schema.columnWatchTable)).toHaveLength(0);
  });

  it("omits the field on public boards", async () => {
    const ctx = await createRestrictedWorkspace();
    const column = await firstColumnOf(ctx.alpha.id);
    mockAuthenticatedSession(ctx.owner);
    await projectAccessApi()(`/column/${column.id}/watch`, { method: "PUT" });
    await db
      .update(schema.projectTable)
      .set({ isPublic: true })
      .where(eq(schema.projectTable.id, ctx.alpha.id));

    const response = await projectAccessApi()(
      `/public-project/${ctx.alpha.id}`,
    );
    expect(response.status).toBe(200);
    expect(await response.text()).not.toContain("watching");
  });

  it("drops the watch when the user loses access to the project", async () => {
    const ctx = await createRestrictedWorkspace();
    const alpha = await firstColumnOf(ctx.alpha.id);
    const beta = await firstColumnOf(ctx.beta.id);
    const member = await addWorkspaceMember(ctx.workspace.id);
    await db.insert(schema.columnWatchTable).values([
      { columnId: alpha.id, userId: member.id },
      { columnId: beta.id, userId: member.id },
    ]);

    await updateMemberProjectAccess({
      workspaceId: ctx.workspace.id,
      actorId: ctx.owner.id,
      userId: member.id,
      projectAccess: "selected",
      projectIds: [ctx.beta.id],
    });

    const rows = await db.select().from(schema.columnWatchTable);
    expect(rows.map((row) => row.columnId)).toEqual([beta.id]);
  });

  it("drops every watch when the user leaves the workspace", async () => {
    const ctx = await createRestrictedWorkspace();
    const alpha = await firstColumnOf(ctx.alpha.id);
    const member = await addWorkspaceMember(ctx.workspace.id);
    await db.insert(schema.columnWatchTable).values([
      { columnId: alpha.id, userId: member.id },
      { columnId: alpha.id, userId: ctx.owner.id },
    ]);
    await db
      .delete(schema.workspaceUserTable)
      .where(eq(schema.workspaceUserTable.userId, member.id));

    await handleMemberRemoved({
      workspaceId: ctx.workspace.id,
      userId: member.id,
      userRole: null,
    });

    const rows = await db.select().from(schema.columnWatchTable);
    expect(rows.map((row) => row.userId)).toEqual([ctx.owner.id]);
  });
});
