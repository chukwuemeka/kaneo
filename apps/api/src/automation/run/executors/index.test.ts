import { describe, expect, it } from "vite-plus/test";
import { executorFor } from ".";

describe("executorFor", () => {
  it("leaves sort_column to a later workstream", () => {
    expect(
      executorFor({ type: "sort_column", by: "priority", direction: "asc" }),
    ).toBeUndefined();
  });

  it("registers task and outbound actions", () => {
    expect(executorFor({ type: "unassign" })).toBeDefined();
    expect(
      executorFor({ type: "call_webhook", url: "https://example.test/hook" }),
    ).toBeDefined();
  });
});
