import { sql } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import { createApp } from "../../apps/api/src/index";
import { mockAnonymousSession, mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";

const m = vi.hoisted(() => ({ publish: vi.fn(async () => undefined) }));
vi.mock("../../apps/api/src/events", async (original) => ({
  ...(await original<object>()),
  publishEvent: m.publish,
}));
beforeEach(async () => {
  await resetTestDatabase();
  vi.clearAllMocks();
});

type Checklist = {
  id: string;
  title: string;
  position: number;
  items: {
    id: string;
    title: string;
    isCompleted: boolean;
    completedAt: string | null;
  }[];
};

async function context(role = "member") {
  const member = await createWorkspaceMember({ role });
  const { project } = await createProjectFixture({
    workspaceId: member.workspace.id,
  });
  const [task] = await db
    .insert(schema.taskTable)
    .values({ projectId: project.id, title: "Task", number: 1 })
    .returning();
  return { ...member, project, task };
}

function request(path: string, method: string, body?: unknown) {
  return createApp().app.request(`/api/checklist/task${path}`, {
    method,
    ...(body === undefined
      ? {}
      : {
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        }),
  });
}

async function seedChecklist(taskId: string, items: string[] = []) {
  const [checklist] = await db
    .insert(schema.taskChecklistTable)
    .values({ taskId, title: "Seeded" })
    .returning();
  const seeded = [];
  for (const [position, title] of items.entries()) {
    const [item] = await db
      .insert(schema.taskChecklistItemTable)
      .values({ checklistId: checklist.id, title, position })
      .returning();
    seeded.push(item);
  }
  return { checklist, items: seeded };
}

async function json(response: Response) {
  expect(response.status).toBe(200);
  return (await response.json()) as Checklist[];
}

describe("task checklists", () => {
  it("creates, renames, fills, completes and deletes a checklist", async () => {
    const own = await context();
    mockAuthenticatedSession(own.user);
    const base = `/${own.task.id}`;

    const [created] = await json(
      await request(base, "POST", { title: "  Launch  " }),
    );
    expect(created).toMatchObject({ title: "Launch", items: [] });

    await json(
      await request(`${base}/${created.id}`, "PATCH", { title: "Release" }),
    );
    await json(
      await request(`${base}/${created.id}/item`, "POST", { title: "Tag" }),
    );
    const [filled] = await json(
      await request(`${base}/${created.id}/item`, "POST", { title: "Notes" }),
    );
    expect(filled.title).toBe("Release");
    expect(filled.items.map((item) => item.title)).toEqual(["Tag", "Notes"]);

    const tag = filled.items[0];
    const [completed] = await json(
      await request(`${base}/${created.id}/item/${tag.id}`, "PATCH", {
        isCompleted: true,
      }),
    );
    expect(completed.items[0]).toMatchObject({ isCompleted: true });
    expect(completed.items[0].completedAt).not.toBeNull();

    const [reopened] = await json(
      await request(`${base}/${created.id}/item/${tag.id}`, "PATCH", {
        isCompleted: false,
        title: "Tag v2",
      }),
    );
    expect(reopened.items[0]).toMatchObject({
      title: "Tag v2",
      isCompleted: false,
      completedAt: null,
    });

    const [afterItemDelete] = await json(
      await request(`${base}/${created.id}/item/${tag.id}`, "DELETE"),
    );
    expect(afterItemDelete.items.map((item) => item.title)).toEqual(["Notes"]);

    expect(
      await json(await request(`${base}/${created.id}`, "DELETE")),
    ).toEqual([]);
    expect(await db.query.taskChecklistItemTable.findMany()).toHaveLength(0);
    expect(m.publish).toHaveBeenCalledTimes(8);
    expect(m.publish).toHaveBeenLastCalledWith(
      "task.checklist_updated",
      expect.objectContaining({
        taskId: own.task.id,
        projectId: own.project.id,
        userId: own.user.id,
      }),
    );
  });

  it("reorders checklists and items and rejects incomplete orders", async () => {
    const own = await context();
    const first = await seedChecklist(own.task.id, ["a", "b", "c"]);
    const second = await seedChecklist(own.task.id);
    mockAuthenticatedSession(own.user);
    const base = `/${own.task.id}`;

    const reordered = await json(
      await request(`${base}/order`, "PUT", {
        checklistIds: [second.checklist.id, first.checklist.id],
      }),
    );
    expect(reordered.map((list) => list.id)).toEqual([
      second.checklist.id,
      first.checklist.id,
    ]);

    const [a, b, c] = first.items;
    const lists = await json(
      await request(`${base}/${first.checklist.id}/item-order`, "PUT", {
        itemIds: [c.id, a.id, b.id],
      }),
    );
    expect(lists[1].items.map((item) => item.title)).toEqual(["c", "a", "b"]);

    for (const itemIds of [
      [a.id, b.id],
      [a.id, a.id, b.id],
    ]) {
      expect(
        (
          await request(`${base}/${first.checklist.id}/item-order`, "PUT", {
            itemIds,
          })
        ).status,
      ).toBe(400);
    }
    expect(
      (
        await request(`${base}/order`, "PUT", {
          checklistIds: [first.checklist.id],
        })
      ).status,
    ).toBe(400);
  });

  it("enforces the checklist and item caps, including concurrent creates", async () => {
    const own = await context();
    mockAuthenticatedSession(own.user);
    await db.insert(schema.taskChecklistTable).values(
      Array.from({ length: 18 }, (_, position) => ({
        taskId: own.task.id,
        title: `List ${position}`,
        position,
      })),
    );
    const statuses = await Promise.all(
      [1, 2, 3, 4].map(
        async (n) =>
          (await request(`/${own.task.id}`, "POST", { title: `New ${n}` }))
            .status,
      ),
    );
    expect(statuses.filter((status) => status === 200)).toHaveLength(2);
    expect(statuses.filter((status) => status === 400)).toHaveLength(2);
    expect(await db.query.taskChecklistTable.findMany()).toHaveLength(20);

    const { checklist } = await seedChecklist(own.task.id);
    await db
      .delete(schema.taskChecklistTable)
      .where(sql`${schema.taskChecklistTable.id} <> ${checklist.id}`);
    await db.insert(schema.taskChecklistItemTable).values(
      Array.from({ length: 200 }, (_, position) => ({
        checklistId: checklist.id,
        title: `Item ${position}`,
        position,
      })),
    );
    expect(
      (
        await request(`/${own.task.id}/${checklist.id}/item`, "POST", {
          title: "One more",
        })
      ).status,
    ).toBe(400);
  });

  it("rejects blank titles", async () => {
    const own = await context();
    mockAuthenticatedSession(own.user);
    expect(
      (await request(`/${own.task.id}`, "POST", { title: "   " })).status,
    ).toBe(400);
    expect(await db.query.taskChecklistTable.findMany()).toHaveLength(0);
  });

  it("requires authentication", async () => {
    const own = await context();
    const { checklist } = await seedChecklist(own.task.id);
    mockAnonymousSession();
    expect((await request(`/${own.task.id}`, "GET")).status).toBe(401);
    expect(
      (await request(`/${own.task.id}`, "POST", { title: "New" })).status,
    ).toBe(401);
    expect(
      (await request(`/${own.task.id}/${checklist.id}`, "DELETE")).status,
    ).toBe(401);
    expect(await db.query.taskChecklistTable.findMany()).toHaveLength(1);
  });

  it("allows viewers to read but not change checklists", async () => {
    const own = await context("viewer");
    const { checklist, items } = await seedChecklist(own.task.id, ["a"]);
    mockAuthenticatedSession(own.user);
    const listed = await json(await request(`/${own.task.id}`, "GET"));
    expect(listed).toMatchObject([
      { id: checklist.id, items: [{ title: "a" }] },
    ]);
    expect(
      (await request(`/${own.task.id}`, "POST", { title: "New" })).status,
    ).toBe(403);
    expect(
      (
        await request(
          `/${own.task.id}/${checklist.id}/item/${items[0].id}`,
          "PATCH",
          { isCompleted: true },
        )
      ).status,
    ).toBe(403);
    expect(
      (await request(`/${own.task.id}/${checklist.id}`, "DELETE")).status,
    ).toBe(403);
    expect(m.publish).not.toHaveBeenCalled();
  });

  it("rejects foreign workspaces and checklists from another task", async () => {
    const own = await context();
    const other = await context();
    const foreign = await seedChecklist(other.task.id, ["x"]);
    const [sibling] = await db
      .insert(schema.taskTable)
      .values({ projectId: own.project.id, title: "Sibling", number: 2 })
      .returning();
    const siblingList = await seedChecklist(sibling.id, ["y"]);
    mockAuthenticatedSession(own.user);

    expect((await request(`/${other.task.id}`, "GET")).status).toBe(404);
    for (const target of [foreign, siblingList]) {
      const path = `/${own.task.id}/${target.checklist.id}`;
      expect((await request(path, "DELETE")).status).toBe(404);
      expect(
        (await request(`${path}/item`, "POST", { title: "Sneak" })).status,
      ).toBe(404);
      expect(
        (
          await request(`${path}/item/${target.items[0].id}`, "PATCH", {
            isCompleted: true,
          })
        ).status,
      ).toBe(404);
    }

    const own2 = await seedChecklist(own.task.id);
    expect(
      (
        await request(
          `/${own.task.id}/${own2.checklist.id}/item/${foreign.items[0].id}`,
          "DELETE",
        )
      ).status,
    ).toBe(404);
    expect(await db.query.taskChecklistItemTable.findMany()).toHaveLength(2);
    expect(m.publish).not.toHaveBeenCalled();
  });
});
