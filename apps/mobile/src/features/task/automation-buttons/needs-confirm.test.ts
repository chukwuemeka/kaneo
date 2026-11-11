import { describe, expect, it } from "vite-plus/test";

import { needsConfirm } from "./needs-confirm";

const columns = [
  { id: "todo", isFinal: false },
  { id: "done", isFinal: true },
];

describe("needsConfirm", () => {
  it("asks for destructive steps", () => {
    expect(needsConfirm([{ type: "unassign" }], columns)).toBe(true);
    expect(needsConfirm([{ type: "remove_label" }], columns)).toBe(true);
    expect(needsConfirm([{ type: "clear_due_date" }], columns)).toBe(true);
  });

  it("asks only when moving into a final column", () => {
    expect(
      needsConfirm([{ type: "move_to_column", columnId: "done" }], columns),
    ).toBe(true);
    expect(
      needsConfirm([{ type: "move_to_column", columnId: "todo" }], columns),
    ).toBe(false);
  });

  it("runs other steps straight away", () => {
    expect(
      needsConfirm([{ type: "set_priority" }, { type: "add_label" }], columns),
    ).toBe(false);
  });
});
