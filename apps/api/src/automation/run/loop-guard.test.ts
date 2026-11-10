import { describe, expect, it } from "vite-plus/test";
import { loopStopReason } from "./loop-guard";

describe("loopStopReason", () => {
  it("allows a fresh run and short chains", () => {
    expect(loopStopReason([], "a")).toBeNull();
    expect(loopStopReason(["b", "c"], "a")).toBeNull();
  });

  it("stops a rule that is already in the chain", () => {
    expect(loopStopReason(["a", "b"], "a")).toMatch(/already running/);
  });

  it("stops at depth 3", () => {
    expect(loopStopReason(["b", "c", "d"], "a")).toMatch(/at most 3/);
  });
});
