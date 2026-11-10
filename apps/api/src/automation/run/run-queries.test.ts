import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { canActInProject } from "./run-queries";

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
