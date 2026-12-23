import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { canActInProject, loadTemplateLookups } from "./run-queries";
import type { TaskRow } from "./types";

const { fake, canAccess } = await vi.hoisted(async () => {
  const { queuedDb } = await import("./queued-db");
  return { fake: queuedDb(), canAccess: vi.fn() };
});
vi.mock("../../database", () => ({ default: fake.db }));
vi.mock("../../project-access/can-access-project", () => ({
  canAccessProject: canAccess,
}));

describe("canActInProject", () => {
  beforeEach(() => {
    fake.reset();
    canAccess.mockReset();
  });

  it("requires membership and project access", async () => {
    fake.queue([{ userId: "user-1" }]);
    canAccess.mockResolvedValue(true);
    expect(await canActInProject("user-1", "ws-1", "project-1")).toBe(true);

    fake.queue([{ userId: "user-1" }]);
    canAccess.mockResolvedValue(false);
    expect(await canActInProject("user-1", "ws-1", "project-1")).toBe(false);
  });

  it("refuses someone who left the workspace", async () => {
    fake.queue([]);
    expect(await canActInProject("user-1", "ws-1", "project-1")).toBe(false);
    expect(canAccess).not.toHaveBeenCalled();
  });
});

describe("loadTemplateLookups", () => {
  const task = { projectId: "p1", columnId: "c1", userId: "u1" } as TaskRow;

  beforeEach(() => fake.reset());

  it("returns the project slug, column name and assignee name", async () => {
    fake.queue([
      { projectSlug: "web", columnName: "Doing", assigneeName: "Ada" },
    ]);
    expect(await loadTemplateLookups(task)).toEqual({
      projectSlug: "web",
      columnName: "Doing",
      assigneeName: "Ada",
    });
  });

  it("leaves the column name null for a task without a column", async () => {
    fake.queue([{ projectSlug: "web", columnName: null, assigneeName: "Ada" }]);
    expect(await loadTemplateLookups({ ...task, columnId: null })).toEqual({
      projectSlug: "web",
      columnName: null,
      assigneeName: "Ada",
    });
  });

  it("leaves the assignee name null for an unassigned task", async () => {
    fake.queue([
      { projectSlug: "web", columnName: "Doing", assigneeName: null },
    ]);
    expect(await loadTemplateLookups({ ...task, userId: null })).toEqual({
      projectSlug: "web",
      columnName: "Doing",
      assigneeName: null,
    });
  });

  it("returns all nulls when the project row is missing", async () => {
    fake.queue([]);
    expect(await loadTemplateLookups(task)).toEqual({
      projectSlug: null,
      columnName: null,
      assigneeName: null,
    });
  });
});
