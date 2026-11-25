import { describe, expect, it } from "vite-plus/test";
import { parseDefinition } from "./parse-definition";

describe("parseDefinition", () => {
  it("rejects move_to_project in integration rules", () => {
    expect(() =>
      parseDefinition({
        trigger: {
          kind: "event",
          event: "integration",
          integrationType: "github",
          eventType: "pull_request_merged",
        },
        actions: [{ type: "move_to_project", targetProjectId: "proj1" }],
      }),
    ).toThrow("Integration rules only support move_to_column actions yet.");
  });
});
