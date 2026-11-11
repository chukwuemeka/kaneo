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
    expect(check({ type: "due_date_within", days: 7 }, { dueDate: null })).toBe(
      false,
    );
  });

  describe("due dates are day starts, due until the day ends", () => {
    const today = new Date("2026-03-10T00:00:00.000Z");
    const tomorrow = new Date("2026-03-11T00:00:00.000Z");
    const yesterday = new Date("2026-03-09T00:00:00.000Z");
    const endOfToday = new Date("2026-03-11T00:00:00.000Z");
    const justAfterToday = new Date("2026-03-11T00:00:00.001Z");
    const at = (
      condition: AutomationCondition,
      dueDate: Date,
      when: Date = now,
    ) => check(condition, { dueDate }, { now: when });
    const overdue: AutomationCondition = { type: "due_date_overdue" };
    const within = (n: number): AutomationCondition => ({
      type: "due_date_within",
      days: n,
    });

    it("is not overdue during the due day", () => {
      expect(at(overdue, today, today)).toBe(false);
      expect(at(overdue, today)).toBe(false);
      expect(at(overdue, today, endOfToday)).toBe(false);
    });

    it("is overdue once the due day ends", () => {
      expect(at(overdue, today, justAfterToday)).toBe(true);
      expect(at(overdue, yesterday)).toBe(true);
      expect(at(overdue, tomorrow)).toBe(false);
    });

    it("counts a task due today as within 0 days until the day ends", () => {
      expect(at(within(0), today)).toBe(true);
      expect(at(within(0), today, endOfToday)).toBe(true);
      expect(at(within(0), today, justAfterToday)).toBe(false);
    });

    it("counts tomorrow from 1 day", () => {
      expect(at(within(0), tomorrow)).toBe(false);
      expect(at(within(1), tomorrow)).toBe(true);
      expect(at(within(7), yesterday)).toBe(false);
    });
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
