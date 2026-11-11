import { describe, expect, it } from "vite-plus/test";
import { isBatchable } from "./batchable";

describe("isBatchable", () => {
  it("accepts bulk-writable steps", () => {
    expect(
      isBatchable([
        { type: "set_priority", priority: "high" },
        { type: "sort_column", by: "priority", direction: "desc" },
      ]),
    ).toBe(true);
  });

  it("rejects runs with any per-task step", () => {
    expect(
      isBatchable([
        { type: "unassign" },
        { type: "add_comment", body: "Done" },
      ] as never),
    ).toBe(false);
    expect(isBatchable([])).toBe(false);
  });
});
