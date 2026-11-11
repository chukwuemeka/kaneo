import { describe, expect, it } from "vite-plus/test";
import { executorFor } from ".";

describe("executorFor", () => {
  it("leaves outbound actions to a later workstream", () => {
    expect(
      executorFor({ type: "call_webhook", url: "https://example.test/hook" }),
    ).toBeUndefined();
  });

  it("registers task and sort actions", () => {
    expect(executorFor({ type: "unassign" })).toBeDefined();
    expect(
      executorFor({ type: "sort_column", by: "priority", direction: "asc" }),
    ).toBeDefined();
  });
});
