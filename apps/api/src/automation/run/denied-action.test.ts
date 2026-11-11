import { describe, expect, it } from "vite-plus/test";
import type { AutomationAction } from "../definition/actions";
import { firstDeniedAction, firstUnsupportedAction } from "./denied-action";

const actions: AutomationAction[] = [
  { type: "set_priority", priority: "high" },
  { type: "unassign" },
];

describe("firstDeniedAction", () => {
  it("returns -1 when every step is allowed", () => {
    expect(firstDeniedAction(actions, () => true)).toBe(-1);
  });

  it("finds the first step needing a missing permission", () => {
    const memberOnly = (p: Record<string, string[]>) =>
      !p.task?.includes("assign");
    expect(firstDeniedAction(actions, memberOnly)).toBe(1);
  });

  it("treats a step without an executor as denied", () => {
    // Every v1 action has an executor, so use an unknown type.
    const withUnknown = [
      ...actions,
      { type: "not_an_action" },
    ] as unknown as AutomationAction[];
    expect(firstDeniedAction(withUnknown, () => true)).toBe(2);
    expect(firstUnsupportedAction(withUnknown)).toBe(2);
    expect(firstUnsupportedAction(actions)).toBe(-1);
  });
});
