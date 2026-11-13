import { describe, expect, it } from "vite-plus/test";
import { checklistProgress } from "./checklist-progress";

describe("checklistProgress", () => {
  it("counts completed items and rounds the percentage", () => {
    expect(
      checklistProgress([
        { isCompleted: true },
        { isCompleted: false },
        { isCompleted: false },
      ]),
    ).toEqual({ completed: 1, total: 3, percent: 33 });
  });

  it("reports zero for an empty checklist", () => {
    expect(checklistProgress([])).toEqual({
      completed: 0,
      total: 0,
      percent: 0,
    });
  });
});
