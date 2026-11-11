import { describe, expect, it } from "vite-plus/test";
import type { AutomationAction } from "@/fetchers/automation/types";
import { hasDestructiveStep } from "./needs-confirm";

const columns = [
  { id: "doing", isFinal: false },
  { id: "done", isFinal: true },
];
const actions = (...list: unknown[]) => list as AutomationAction[];

describe("hasDestructiveStep", () => {
  it("flags unassign, remove_label and clear_due_date", () => {
    for (const type of ["unassign", "remove_label", "clear_due_date"])
      expect(hasDestructiveStep(actions({ type }), columns)).toBe(true);
  });

  it("flags a move into a final column only", () => {
    expect(
      hasDestructiveStep(
        actions({ type: "move_to_column", columnId: "done" }),
        columns,
      ),
    ).toBe(true);
    expect(
      hasDestructiveStep(
        actions({ type: "move_to_column", columnId: "doing" }),
        columns,
      ),
    ).toBe(false);
  });

  it("leaves other steps alone", () => {
    expect(
      hasDestructiveStep(
        actions({ type: "set_priority", priority: "high" }),
        columns,
      ),
    ).toBe(false);
  });
});
