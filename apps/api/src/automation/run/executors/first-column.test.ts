import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { firstColumnSlug } from "./first-column";

const { fake } = await vi.hoisted(async () => {
  const { queuedDb } = await import("../queued-db");
  return { fake: queuedDb() };
});
vi.mock("../../../database", () => ({ default: fake.db }));

describe("firstColumnSlug", () => {
  beforeEach(() => fake.reset());

  it("returns the first column's slug", async () => {
    fake.queue([{ slug: "backlog" }]);
    expect(await firstColumnSlug("project-1")).toBe("backlog");
  });

  it("fails for a project without columns", async () => {
    fake.queue([]);
    await expect(firstColumnSlug("project-1")).rejects.toThrow("no columns");
  });
});
