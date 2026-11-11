import type { ConditionContext, ConditionTask } from "./condition-subject";
import { DUE_DATE_DURATION_MS } from "../scheduler/reminder-timing";
import type { AutomationCondition } from "./definition/conditions";

function matches(
  task: ConditionTask,
  condition: AutomationCondition,
  context: ConditionContext,
): boolean {
  switch (condition.type) {
    case "column_is":
      return (
        task.columnId !== null && condition.columnIds.includes(task.columnId)
      );
    case "column_is_not":
      return (
        task.columnId === null || !condition.columnIds.includes(task.columnId)
      );
    case "column_is_final":
      return task.columnIsFinal === condition.value;
    case "has_label":
      return task.labelIds.includes(condition.labelId);
    case "lacks_label":
      return !task.labelIds.includes(condition.labelId);
    case "assignee_is":
      return (
        task.assigneeId !== null && condition.userIds.includes(task.assigneeId)
      );
    case "is_unassigned":
      return task.assigneeId === null;
    case "priority_is":
      return (condition.priorities as readonly string[]).includes(
        task.priority,
      );
    case "due_date_is_set":
      return task.dueDate !== null;
    case "due_date_overdue":
      // Due dates are day starts; a task stays due until that day ends.
      return (
        task.dueDate !== null &&
        context.now.getTime() > task.dueDate.getTime() + DUE_DATE_DURATION_MS
      );
    case "due_date_within": {
      if (task.dueDate === null) return false;
      // Not yet overdue, and the due day starts within N days (0 = today).
      const dueStart = task.dueDate.getTime();
      const now = context.now.getTime();
      return (
        now <= dueStart + DUE_DATE_DURATION_MS &&
        dueStart <= now + condition.days * DUE_DATE_DURATION_MS
      );
    }
    case "custom_field_equals":
      return task.customFieldValues[condition.fieldId] === condition.value;
    case "custom_field_is_empty": {
      const value = task.customFieldValues[condition.fieldId];
      return value == null || value.trim() === "";
    }
    case "triggered_by_user":
      return (
        !context.triggeredByAutomation &&
        context.triggeredByUserId !== null &&
        condition.userIds.includes(context.triggeredByUserId)
      );
    case "not_triggered_by_automation":
      return !context.triggeredByAutomation;
  }
}

/** True when every condition holds (v1 conditions are ANDed). */
export function evaluateConditions(
  task: ConditionTask,
  conditions: readonly AutomationCondition[],
  context: ConditionContext,
): boolean {
  return conditions.every((condition) => matches(task, condition, context));
}
