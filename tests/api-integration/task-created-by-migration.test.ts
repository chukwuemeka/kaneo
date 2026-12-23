import { readFileSync } from "node:fs";
import { eq, sql } from "drizzle-orm";
import { beforeEach, expect, it } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";

const backfill = readFileSync(
  new URL("../../apps/api/drizzle/0086_task_created_by.sql", import.meta.url),
  "utf8",
)
  .split("--> statement-breakpoint")
  .find((statement) => statement.trim().startsWith("UPDATE"))!;

beforeEach(resetTestDatabase);

it("backfills created_by from the earliest created activity of an existing user", async () => {
  const { user, workspace } = await createWorkspaceMember();
  const other = await createWorkspaceMember();
  const { project } = await createProjectFixture({ workspaceId: workspace.id });
  const [first, none, deleted, nonCreated] = await db
    .insert(schema.taskTable)
    .values(
      [1, 2, 3, 4].map((number) => ({
        projectId: project.id,
        title: `Task ${number}`,
        number,
      })),
    )
    .returning();
  await db.insert(schema.activityTable).values([
    {
      taskId: first.id,
      type: "created",
      userId: other.user.id,
      createdAt: new Date("2026-02-01T00:00:00Z"),
    },
    {
      taskId: first.id,
      type: "created",
      userId: user.id,
      createdAt: new Date("2026-01-01T00:00:00Z"),
    },
    { taskId: deleted.id, type: "created", userId: other.user.id },
    { taskId: nonCreated.id, type: "comment", userId: user.id },
  ]);
  await db
    .delete(schema.userTable)
    .where(eq(schema.userTable.id, other.user.id));

  await db.execute(sql.raw(backfill));

  const rows = await db.select().from(schema.taskTable);
  const createdBy = (id: string) => rows.find((r) => r.id === id)?.createdBy;
  expect(createdBy(first.id)).toBe(user.id);
  expect(createdBy(none.id)).toBeNull();
  expect(createdBy(deleted.id)).toBeNull();
  expect(createdBy(nonCreated.id)).toBeNull();
});
