import { describe, expect, it } from "vite-plus/test";

import { checklistProgress } from "./checklist-progress";

describe("checklistProgress", () => {
  it("counts completed items", () => {
    expect(
      checklistProgress([{ isCompleted: true }, { isCompleted: false }]),
    ).toEqual({ completed: 1, total: 2, ratio: 0.5 });
  });

  it("handles an empty checklist", () => {
    expect(checklistProgress([])).toEqual({
      completed: 0,
      total: 0,
      ratio: 0,
    });
  });
});
