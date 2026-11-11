import { describe, expect, it } from "vite-plus/test";
import { useRunningButtons } from "./running-buttons-store";

describe("useRunningButtons", () => {
  it("allows one run per scope at a time", () => {
    const { start, finish } = useRunningButtons.getState();
    expect(start("t1", "b1")).toBe(true);
    expect(start("t1", "b2")).toBe(false);
    expect(start("t2", "b2")).toBe(true);
    expect(useRunningButtons.getState().running).toEqual({
      t1: "b1",
      t2: "b2",
    });
    finish("t1");
    expect(start("t1", "b2")).toBe(true);
  });
});
