import { describe, expect, it } from "vite-plus/test";
import { automationAttribution } from "./automation-attribution";

describe("automationAttribution", () => {
  it("reads the rule name the API stores", () => {
    expect(
      automationAttribution({
        oldPriority: "low",
        automation: { id: "r1", name: "Close out" },
      }),
    ).toBe("Close out");
  });

  it("ignores activity outside an automation and malformed tags", () => {
    expect(automationAttribution({ oldPriority: "low" })).toBeNull();
    expect(automationAttribution(null)).toBeNull();
    expect(automationAttribution({ automation: "x" })).toBeNull();
    expect(automationAttribution({ automation: { name: " " } })).toBeNull();
  });
});
