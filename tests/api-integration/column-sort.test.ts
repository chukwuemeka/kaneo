import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import { createApp } from "../../apps/api/src/index";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";

const publish = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock("../../apps/api/src/events", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../apps/api/src/events")>()),
  publishEvent: publish,
}));

beforeEach(async () => {
  await resetTestDatabase();
  vi.clearAllMocks();
});

async function seed(role = "member") {
  const member = await createWorkspaceMember({ role });
  const { project, columns } = await createProjectFixture({
    workspaceId: member.workspace.id,
  });
  const rows = await db
    .insert(schema.taskTable)
    .values(
      ["Charlie", "alpha", "Bravo"].map((title, i) => ({
        projectId: project.id,
        number: i + 1,
        title,
        status: columns.todo.slug,
        columnId: columns.todo.id,
        position: i + 1,
      })),
    )
    .returning();
  return { ...member, project, columns, rows };
}

function post(columnId: string, body: unknown) {
  const { app } = createApp();
  return app.request(`/api/column/${columnId}/sort`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /column/:id/sort", () => {
  it("sorts by title ascending and publishes one reordered event", async () => {
    const { user, project, columns, rows } = await seed();
    mockAuthenticatedSession(user);

    const response = await post(columns.todo.id, {
      by: "title",
      direction: "asc",
    });

    expect(response.status).toBe(200);
    const stored = await db.query.taskTable.findMany({
      where: eq(schema.taskTable.columnId, columns.todo.id),
      orderBy: (t, { asc }) => asc(t.position),
    });
    expect(stored.map((t) => t.title)).toEqual(["alpha", "Bravo", "Charlie"]);
    const { tasks } = await response.json();
    expect(tasks.length).toBeGreaterThan(0);
    expect(rows).toHaveLength(3);
    const reordered = publish.mock.calls.filter(
      ([name]) => name === "tasks.reordered",
    );
    expect(reordered).toHaveLength(1);
    expect(reordered[0][1]).toMatchObject({
      projectId: project.id,
      userId: user.id,
    });
  });

  it("refuses a viewer without task:update", async () => {
    const { user, columns } = await seed("viewer");
    mockAuthenticatedSession(user);
    const response = await post(columns.todo.id, { by: "title" });
    expect(response.status).toBe(403);
    expect(publish).not.toHaveBeenCalled();
  });

  it("returns 404 for an unknown column and one in another workspace", async () => {
    const { user } = await seed();
    const other = await seed();
    mockAuthenticatedSession(user);
    expect((await post("missing-column", { by: "title" })).status).toBe(404);
    expect((await post(other.columns.todo.id, { by: "title" })).status).toBe(
      404,
    );
  });

  it("returns 400 for custom_field without a usable fieldId", async () => {
    const { user, columns } = await seed();
    mockAuthenticatedSession(user);
    expect((await post(columns.todo.id, { by: "custom_field" })).status).toBe(
      400,
    );
    expect(
      (await post(columns.todo.id, { by: "custom_field", fieldId: "nope" }))
        .status,
    ).toBe(400);
    expect(publish).not.toHaveBeenCalled();
  });
});
