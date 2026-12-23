import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import {
  drainAutomationRuns,
  registerAutomationSubscriber,
} from "../../apps/api/src/automation/subscribe";
import db, { schema } from "../../apps/api/src/database";
import updateTaskStatus from "../../apps/api/src/task/controllers/update-task-status";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";
import { projectAccessApi } from "./helpers/project-access/project-access-api";

// Calls through so the automation subscriber still sees events.
const publish = vi.hoisted(() => vi.fn());
vi.mock("../../apps/api/src/events", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../../apps/api/src/events")>();
  publish.mockImplementation(actual.publishEvent);
  return { ...actual, publishEvent: publish };
});

registerAutomationSubscriber();

beforeEach(async () => {
  await resetTestDatabase();
  publish.mockClear();
});

async function seed() {
  const owner = await createWorkspaceMember({ role: "owner" });
  const { project, columns } = await createProjectFixture({
    workspaceId: owner.workspace.id,
  });
  mockAuthenticatedSession(owner.user);
  const rows = await db
    .insert(schema.taskTable)
    .values(
      [
        { title: "Moving", column: columns.todo, position: 1 },
        { title: "Done A", column: columns.done, position: 0 },
        { title: "Done B", column: columns.done, position: 4 },
      ].map(({ title, column, position }, i) => ({
        projectId: project.id,
        number: i + 1,
        title,
        status: column.slug,
        columnId: column.id,
        position,
      })),
    )
    .returning();
  return { user: owner.user, project, columns, rows };
}

describe("place_in_column action", () => {
  it("places a task at the top after moving it, with one reordered event", async () => {
    const { user, project, columns, rows } = await seed();
    const response = await projectAccessApi()(
      "/automation/project/" + project.id,
      {
        method: "POST",
        body: {
          name: "Done goes first",
          trigger: {
            kind: "event",
            event: "task.moved",
            toColumnId: columns.done.id,
          },
          actions: [
            { type: "move_to_column", columnId: columns.done.id },
            { type: "place_in_column", placement: "top" },
          ],
        },
      },
    );
    expect(response.status).toBe(200);

    await updateTaskStatus({
      id: rows[0].id,
      status: columns.done.slug,
      currentUserId: user.id,
    });
    await drainAutomationRuns();

    const done = await db
      .select()
      .from(schema.taskTable)
      .where(eq(schema.taskTable.columnId, columns.done.id));
    done.sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
    expect(done[0]?.id).toBe(rows[0].id);

    expect(done.map((task) => task.position)).toEqual([0, 1, 5]);
    const reordered = publish.mock.calls.filter(
      ([name]) => name === "tasks.reordered",
    );
    expect(reordered).toHaveLength(1);
    expect(reordered[0]?.[1]).toMatchObject({
      projectId: project.id,
      tasks: expect.arrayContaining([
        expect.objectContaining({ id: rows[0].id, position: 0 }),
      ]),
    });
  });
});
