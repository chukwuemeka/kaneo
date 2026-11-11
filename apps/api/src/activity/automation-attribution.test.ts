import { describe, expect, it } from "vite-plus/test";
import { eventContext } from "../events";
import { withAutomationAttribution } from "./automation-attribution";

describe("withAutomationAttribution", () => {
  it("leaves activity outside an automation unchanged", () => {
    expect(withAutomationAttribution({ a: 1 })).toEqual({ a: 1 });
    expect(withAutomationAttribution(undefined)).toBeNull();
  });

  it("adds the running rule", () => {
    const store = {
      initiatorId: "automation:r1",
      automation: {
        id: "r1",
        name: "Close out",
        kind: "event",
        chain: ["r1"],
      },
    };
    expect(
      eventContext.run(store, () => withAutomationAttribution({ a: 1 })),
    ).toEqual({
      a: 1,
      automation: { id: "r1", name: "Close out", kind: "event" },
    });
  });
});
