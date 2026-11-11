import { describe, expect, it } from "vite-plus/test";
import { automationAttribution } from "./automation-attribution";

describe("automationAttribution", () => {
  it("reads the name and maps the kind to its source", () => {
    const tag = (kind?: string) =>
      automationAttribution({ automation: { id: "r1", name: "Close", kind } });
    expect(tag("manual_card")).toEqual({ name: "Close", source: "button" });
    expect(tag("manual_board")?.source).toBe("button");
    expect(tag("event")?.source).toBe("rule");
    expect(tag("due_relative")?.source).toBe("due");
    expect(tag(undefined)?.source).toBe("unknown");
  });

  it("ignores activity outside an automation and malformed tags", () => {
    expect(automationAttribution({ oldPriority: "low" })).toBeNull();
    expect(automationAttribution(null)).toBeNull();
    expect(automationAttribution({ automation: "x" })).toBeNull();
    expect(automationAttribution({ automation: { name: " " } })).toBeNull();
  });
});

describe("ruleIsActor", () => {
  it("credits the member for buttons and the rule otherwise", async () => {
    const { ruleIsActor } = await import("./automation-attribution");
    expect(ruleIsActor({ name: "B", source: "button" }, true)).toBe(false);
    expect(ruleIsActor({ name: "R", source: "rule" }, true)).toBe(true);
    expect(ruleIsActor({ name: "D", source: "due" }, false)).toBe(true);
    expect(ruleIsActor({ name: "U", source: "unknown" }, true)).toBe(false);
    expect(ruleIsActor({ name: "U", source: "unknown" }, false)).toBe(true);
  });
});
