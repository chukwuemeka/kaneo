import { describe, expect, it, vi } from "vite-plus/test";
import { createEventRuleCache } from "./event-rule-cache";

describe("createEventRuleCache", () => {
  it("loads once per project until invalidated", async () => {
    const load = vi.fn(async () => []);
    const cache = createEventRuleCache(load);
    await cache.get("p");
    await cache.get("p");
    expect(load).toHaveBeenCalledTimes(1);
    cache.invalidate("p");
    await cache.get("p");
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("does not keep a failed load", async () => {
    const load = vi
      .fn<() => Promise<never[]>>()
      .mockRejectedValueOnce(new Error("db down"))
      .mockResolvedValue([]);
    const cache = createEventRuleCache(load);
    await expect(cache.get("p")).rejects.toThrow("db down");
    await expect(cache.get("p")).resolves.toEqual([]);
  });
});
