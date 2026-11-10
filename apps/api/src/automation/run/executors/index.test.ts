import { describe, expect, it } from "vite-plus/test";
import { executorFor } from ".";

describe("executorFor", () => {
  it("leaves outbound and sort actions to later workstreams", () => {
    expect(
      executorFor({ type: "call_webhook", url: "https://example.test/hook" }),
    ).toBeUndefined();
    expect(
      executorFor({ type: "sort_column", by: "priority", direction: "asc" }),
    ).toBeUndefined();
  });

  it("registers task actions", () => {
    expect(executorFor({ type: "unassign" })).toBeDefined();
  });
});
