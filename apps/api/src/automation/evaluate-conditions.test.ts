import { describe, expect, it } from "vite-plus/test";
import type { ConditionContext, ConditionTask } from "./condition-subject";
import type { AutomationCondition } from "./definition/conditions";
import { evaluateConditions } from "./evaluate-conditions";

const now = new Date("2026-03-10T09:00:00.000Z");
const days = (n: number) => new Date(now.getTime() + n * 86_400_000);

const task: ConditionTask = {
  columnId: "col-done",
  columnIsFinal: true,
  labelIds: ["bug"],
  assigneeId: "ada",
  priority: "high",
  dueDate: days(2),
  customFieldValues: { points: "3", note: "  " },
};

const context: ConditionContext = {
  now,
  triggeredByUserId: "ada",
  triggeredByAutomation: false,
};

const check = (
  condition: AutomationCondition,
  overrides: Partial<ConditionTask> = {},
  ctx: Partial<ConditionContext> = {},
) =>
  evaluateConditions({ ...task, ...overrides }, [condition], {
    ...context,
    ...ctx,
  });

describe("evaluateConditions", () => {
  it("passes with no conditions", () => {
    expect(evaluateConditions(task, [], context)).toBe(true);
  });

  it("ANDs every condition", () => {
    const hasBug: AutomationCondition = { type: "has_label", labelId: "bug" };
    const isLow: AutomationCondition = {
      type: "priority_is",
      priorities: ["low"],
    };
    expect(evaluateConditions(task, [hasBug], context)).toBe(true);
    expect(evaluateConditions(task, [hasBug, isLow], context)).toBe(false);
  });

  it("checks columns", () => {
    expect(check({ type: "column_is", columnIds: ["col-done"] })).toBe(true);
    expect(check({ type: "column_is", columnIds: ["col-todo"] })).toBe(false);
    expect(check({ type: "column_is_not", columnIds: ["col-done"] })).toBe(
      false,
    );
    expect(
      check({ type: "column_is_not", columnIds: ["x"] }, { columnId: null }),
    ).toBe(true);
    expect(check({ type: "column_is_final", value: true })).toBe(true);
    expect(check({ type: "column_is_final", value: false })).toBe(false);
  });

  it("checks labels", () => {
    expect(check({ type: "has_label", labelId: "bug" })).toBe(true);
    expect(check({ type: "lacks_label", labelId: "bug" })).toBe(false);
    expect(check({ type: "lacks_label", labelId: "ui" })).toBe(true);
  });

  it("checks assignee and priority", () => {
    expect(check({ type: "assignee_is", userIds: ["ada"] })).toBe(true);
    expect(
      check({ type: "assignee_is", userIds: ["ada"] }, { assigneeId: null }),
    ).toBe(false);
    expect(check({ type: "is_unassigned" })).toBe(false);
    expect(check({ type: "is_unassigned" }, { assigneeId: null })).toBe(true);
    expect(check({ type: "priority_is", priorities: ["high", "urgent"] })).toBe(
      true,
    );
  });

  it("checks due dates", () => {
    expect(check({ type: "due_date_is_set" })).toBe(true);
    expect(check({ type: "due_date_is_set" }, { dueDate: null })).toBe(false);
    expect(check({ type: "due_date_overdue" })).toBe(false);
    expect(check({ type: "due_date_overdue" }, { dueDate: days(-1) })).toBe(
      true,
    );
    expect(check({ type: "due_date_within", days: 2 })).toBe(true);
    expect(check({ type: "due_date_within", days: 1 })).toBe(false);
    expect(
      check({ type: "due_date_within", days: 7 }, { dueDate: days(-1) }),
    ).toBe(false);
    expect(check({ type: "due_date_within", days: 7 }, { dueDate: null })).toBe(
      false,
    );
  });

  it("checks custom fields", () => {
    expect(
      check({ type: "custom_field_equals", fieldId: "points", value: "3" }),
    ).toBe(true);
    expect(
      check({ type: "custom_field_equals", fieldId: "points", value: "5" }),
    ).toBe(false);
    expect(check({ type: "custom_field_is_empty", fieldId: "points" })).toBe(
      false,
    );
    expect(check({ type: "custom_field_is_empty", fieldId: "note" })).toBe(
      true,
    );
    expect(check({ type: "custom_field_is_empty", fieldId: "missing" })).toBe(
      true,
    );
  });

  it("checks who triggered the run", () => {
    expect(check({ type: "triggered_by_user", userIds: ["ada"] })).toBe(true);
    expect(check({ type: "triggered_by_user", userIds: ["bob"] })).toBe(false);
    expect(
      check(
        { type: "triggered_by_user", userIds: ["ada"] },
        {},
        { triggeredByAutomation: true },
      ),
    ).toBe(false);
    expect(check({ type: "not_triggered_by_automation" })).toBe(true);
    expect(
      check(
        { type: "not_triggered_by_automation" },
        {},
        { triggeredByAutomation: true },
      ),
    ).toBe(false);
  });
});
