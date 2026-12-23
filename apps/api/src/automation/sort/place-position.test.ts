import { describe, expect, it } from "vite-plus/test";
import { planPlacement } from "./place-position";

describe("planPlacement", () => {
  it("puts a task one before the lowest position", () => {
    expect(planPlacement(5, [3, 4], "top")).toEqual({
      kind: "set",
      position: 2,
    });
  });
  it("makes room when the lowest position is 0", () => {
    expect(planPlacement(5, [0, 4], "top")).toEqual({
      kind: "shift-others",
      position: 0,
    });
  });
  it("puts a task one after the highest position", () => {
    expect(planPlacement(1, [3, 4], "bottom")).toEqual({
      kind: "set",
      position: 5,
    });
  });
  it("leaves a task that is already first or last", () => {
    expect(planPlacement(1, [3, 4], "top")).toEqual({ kind: "unchanged" });
    expect(planPlacement(9, [3, 4], "bottom")).toEqual({ kind: "unchanged" });
  });
  it("ignores unpositioned tasks and empty columns", () => {
    expect(planPlacement(null, [null, 2], "top")).toEqual({
      kind: "set",
      position: 1,
    });
    expect(planPlacement(1, [], "top")).toEqual({ kind: "unchanged" });
  });
});
