import { describe, expect, it, vi } from "vite-plus/test";
import {
  createEventRuleCache,
  EVENT_RULE_CACHE_TTL_MS,
} from "./event-rule-cache";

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

describe("createEventRuleCache TTL", () => {
  it("reloads a project after the TTL", async () => {
    let now = 0;
    const load = vi.fn(async () => []);
    const cache = createEventRuleCache(load, () => now);
    await cache.get("p");
    now = EVENT_RULE_CACHE_TTL_MS - 1;
    await cache.get("p");
    expect(load).toHaveBeenCalledTimes(1);
    now = EVENT_RULE_CACHE_TTL_MS;
    await cache.get("p");
    expect(load).toHaveBeenCalledTimes(2);
  });
});
