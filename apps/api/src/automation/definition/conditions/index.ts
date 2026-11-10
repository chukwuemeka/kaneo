import { z } from "../../../openapi";
import { assigneeIsConditionSchema } from "./assignee-is";
import { columnIsConditionSchema } from "./column-is";
import { columnIsFinalConditionSchema } from "./column-is-final";
import { columnIsNotConditionSchema } from "./column-is-not";
import { customFieldEqualsConditionSchema } from "./custom-field-equals";
import { customFieldIsEmptyConditionSchema } from "./custom-field-is-empty";
import { dueDateIsSetConditionSchema } from "./due-date-is-set";
import { dueDateOverdueConditionSchema } from "./due-date-overdue";
import { dueDateWithinConditionSchema } from "./due-date-within";
import { hasLabelConditionSchema } from "./has-label";
import { isUnassignedConditionSchema } from "./is-unassigned";
import { lacksLabelConditionSchema } from "./lacks-label";
import { notTriggeredByAutomationConditionSchema } from "./not-triggered-by-automation";
import { priorityIsConditionSchema } from "./priority-is";
import { triggeredByUserConditionSchema } from "./triggered-by-user";

export const conditionSchemas = [
  columnIsConditionSchema,
  columnIsNotConditionSchema,
  columnIsFinalConditionSchema,
  hasLabelConditionSchema,
  lacksLabelConditionSchema,
  assigneeIsConditionSchema,
  isUnassignedConditionSchema,
  priorityIsConditionSchema,
  dueDateIsSetConditionSchema,
  dueDateOverdueConditionSchema,
  dueDateWithinConditionSchema,
  customFieldEqualsConditionSchema,
  customFieldIsEmptyConditionSchema,
  triggeredByUserConditionSchema,
  notTriggeredByAutomationConditionSchema,
] as const;

export const conditionSchema = z.discriminatedUnion("type", conditionSchemas);

// All conditions are ANDed in v1.
export const conditionsSchema = z.array(conditionSchema).max(20);

export type AutomationCondition = z.infer<typeof conditionSchema>;
export type AutomationConditionType = AutomationCondition["type"];
