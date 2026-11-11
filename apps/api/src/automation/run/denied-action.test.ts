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
    const withSort: AutomationAction[] = [
      ...actions,
      { type: "sort_column", by: "priority", direction: "asc" },
    ];
    expect(firstDeniedAction(withSort, () => true)).toBe(2);
    expect(firstUnsupportedAction(withSort)).toBe(2);
    expect(firstUnsupportedAction(actions)).toBe(-1);
  });
});
