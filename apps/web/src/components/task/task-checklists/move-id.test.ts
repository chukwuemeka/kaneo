import { describe, expect, it } from "vite-plus/test";
import { moveId } from "./move-id";

describe("moveId", () => {
  it("moves an id up or down one step", () => {
    expect(moveId(["a", "b", "c"], "b", -1)).toEqual(["b", "a", "c"]);
    expect(moveId(["a", "b", "c"], "b", 1)).toEqual(["a", "c", "b"]);
  });

  it("returns null at the edges or for unknown ids", () => {
    expect(moveId(["a", "b"], "a", -1)).toBeNull();
    expect(moveId(["a", "b"], "b", 1)).toBeNull();
    expect(moveId(["a", "b"], "x", 1)).toBeNull();
  });
});
