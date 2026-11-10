import type { ConditionContext, ConditionTask } from "./condition-subject";
import type { AutomationCondition } from "./definition/conditions";

const DAY_MS = 86_400_000;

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
      return task.dueDate !== null && task.dueDate < context.now;
    case "due_date_within": {
      if (task.dueDate === null) return false;
      const until = context.now.getTime() + condition.days * DAY_MS;
      return task.dueDate >= context.now && task.dueDate.getTime() <= until;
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
