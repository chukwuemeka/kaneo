import { describe, expect, it } from "vite-plus/test";
import { executorFor } from ".";

describe("executorFor", () => {
  it("registers task, sort and outbound actions", () => {
    expect(executorFor({ type: "unassign" })).toBeDefined();
    expect(
      executorFor({ type: "move_to_project", targetProjectId: "project-2" }),
    ).toBeDefined();
    expect(
      executorFor({ type: "sort_column", by: "priority", direction: "asc" }),
    ).toBeDefined();
    expect(
      executorFor({ type: "call_webhook", url: "https://example.test/hook" }),
    ).toBeDefined();
  });
});
