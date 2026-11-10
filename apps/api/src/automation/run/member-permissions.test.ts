import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { memberPermissionChecker } from "./member-permissions";

const { fake } = await vi.hoisted(async () => {
  const { queuedDb } = await import("./queued-db");
  return { fake: queuedDb() };
});
vi.mock("../../database", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../database")>()),
  default: fake.db,
}));

describe("memberPermissionChecker", () => {
  beforeEach(() => fake.reset());

  it("applies the member's built-in role", async () => {
    // user row, membership, stored role rows
    fake.queue([{ role: null }], [{ role: "member" }], []);
    const can = await memberPermissionChecker("ws-1", "user-1");
    expect(can({ task: ["update"] })).toBe(true);
    expect(can({ task: ["assign"] })).toBe(false);
  });

  it("lets instance admins do anything", async () => {
    fake.queue([{ role: "admin" }], [], []);
    const can = await memberPermissionChecker("ws-1", "user-1");
    expect(can({ task: ["assign"] })).toBe(true);
  });

  it("denies non-members and narrows by API key scope", async () => {
    fake.queue([{ role: null }], [], []);
    expect(
      (await memberPermissionChecker("ws-1", "x"))({ task: ["read"] }),
    ).toBe(false);

    fake.queue([{ role: null }], [{ role: "member" }], []);
    const scoped = await memberPermissionChecker("ws-1", "user-1", {
      task: ["read"],
    });
    expect(scoped({ task: ["update"] })).toBe(false);
  });
});
