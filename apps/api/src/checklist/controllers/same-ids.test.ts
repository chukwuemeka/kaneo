import { describe, expect, it } from "vite-plus/test";
import { isSameIdSet } from "./same-ids";

describe("isSameIdSet", () => {
  it("accepts a reordering", () => {
    expect(isSameIdSet(["a", "b", "c"], ["c", "a", "b"])).toBe(true);
  });

  it("rejects missing, extra and duplicate ids", () => {
    expect(isSameIdSet(["a", "b"], ["a"])).toBe(false);
    expect(isSameIdSet(["a", "b"], ["a", "b", "c"])).toBe(false);
    expect(isSameIdSet(["a", "b"], ["a", "a"])).toBe(false);
    expect(isSameIdSet(["a", "b"], ["a", "x"])).toBe(false);
  });
});
