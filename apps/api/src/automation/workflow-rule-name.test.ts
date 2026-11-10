import { describe, expect, it } from "vite-plus/test";
import { workflowRuleName } from "./workflow-rule-name";

describe("workflowRuleName", () => {
  it("names known providers and events", () => {
    expect(workflowRuleName("github", "pr_merged", "Done")).toBe(
      "Pull request merged (GitHub) → Done",
    );
  });

  it("falls back to raw values", () => {
    expect(workflowRuleName("forgejo", "tag_pushed", null)).toBe(
      "tag_pushed (forgejo) → column",
    );
  });
});
