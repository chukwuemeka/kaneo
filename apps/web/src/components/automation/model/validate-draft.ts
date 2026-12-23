import type {
  AutomationAction,
  AutomationCondition,
  AutomationTrigger,
} from "@/fetchers/automation/types";
import { type AutomationDraft, isButtonKind } from "./automation-draft";
import {
  ACTIONS_AFTER_LEAVING,
  CONDITIONS_BLOCKED_AFTER_LEAVING,
  isIntegrationTrigger,
  isLeavingTrigger,
} from "./catalog";
import { parseOffset } from "./relative-offset";

// Values are keys under settings:automations.builder.validation.
export type DraftErrors = Record<string, string>;

function isBlank(value: string | undefined | null) {
  return !value?.trim();
}

function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function triggerError(trigger: AutomationTrigger): string | null {
  if (trigger.kind === "due_relative") {
    return parseOffset(trigger.offset) ? null : "offsetRequired";
  }
  if (trigger.kind === "event" && trigger.event === "integration") {
    return isBlank(trigger.integrationType) || isBlank(trigger.eventType)
      ? "required"
      : null;
  }
  return null;
}

function conditionError(condition: AutomationCondition): string | null {
  switch (condition.type) {
    case "column_is":
    case "column_is_not":
      return condition.columnIds.length ? null : "pickColumn";
    case "assignee_is":
    case "triggered_by_user":
      return condition.userIds.length ? null : "required";
    case "priority_is":
      return condition.priorities.length ? null : "required";
    case "has_label":
    case "lacks_label":
      return isBlank(condition.labelId) ? "required" : null;
    case "custom_field_equals":
    case "custom_field_is_empty":
      return isBlank(condition.fieldId) ? "required" : null;
    default:
      return null;
  }
}

function actionError(action: AutomationAction): string | null {
  switch (action.type) {
    case "move_to_column":
      return isBlank(action.columnId) ? "pickColumn" : null;
    case "move_to_project":
      return isBlank(action.targetProjectId) ? "pickProject" : null;
    case "copy_to_project":
      return isBlank(action.projectId) ? "pickProject" : null;
    case "set_assignee":
      return action.assignee.kind === "user" && isBlank(action.assignee.userId)
        ? "required"
        : null;
    case "add_members":
      return !action.users.length && !action.actor && !action.originator
        ? "membersRequired"
        : null;
    case "add_label":
    case "remove_label":
      return isBlank(action.labelId) ? "required" : null;
    case "set_custom_field":
      return isBlank(action.fieldId) ? "required" : null;
    case "set_due_date":
      return action.due.mode === "absolute"
        ? isBlank(action.due.date)
          ? "required"
          : null
        : parseOffset(action.due.offset)
          ? null
          : "offsetRequired";
    case "create_subtask":
    case "create_linked_task":
      return isBlank(action.titleTemplate) ? "textRequired" : null;
    case "add_comment":
      return isBlank(action.template) ? "textRequired" : null;
    case "notify_members":
    case "send_email": {
      const { recipients } = action;
      if (
        !recipients.assignee &&
        !recipients.originator &&
        !recipients.mentioned &&
        !recipients.userIds.length
      ) {
        return "recipientsRequired";
      }
      if (action.type === "send_email") {
        return isBlank(action.subjectTemplate) || isBlank(action.bodyTemplate)
          ? "textRequired"
          : null;
      }
      return isBlank(action.messageTemplate) ? "textRequired" : null;
    }
    case "post_to_channel":
      if (isBlank(action.integrationId)) return "required";
      return isBlank(action.messageTemplate) ? "textRequired" : null;
    case "call_webhook":
      return isHttpUrl(action.url) ? null : "urlInvalid";
    case "sort_column":
      return action.by === "custom_field" && isBlank(action.fieldId)
        ? "required"
        : null;
    default:
      return null;
  }
}

export function validateDraft(draft: AutomationDraft): DraftErrors {
  const errors: DraftErrors = {};
  if (isButtonKind(draft.trigger.kind) && isBlank(draft.name)) {
    errors.name = "labelRequired";
  }
  const trigger = triggerError(draft.trigger);
  if (trigger) errors.trigger = trigger;
  draft.conditions.forEach((condition, index) => {
    const error = conditionError(condition);
    if (error) errors[`conditions.${index}`] = error;
  });
  if (isIntegrationTrigger(draft.trigger)) {
    if (draft.conditions.length) errors.conditions = "integrationNoConditions";
    draft.actions.forEach((action, index) => {
      if (action.type !== "move_to_column") {
        errors[`actions.${index}`] = "integrationMoveOnly";
      }
    });
  }
  if (isLeavingTrigger(draft.trigger)) {
    draft.conditions.forEach((condition, index) => {
      if (CONDITIONS_BLOCKED_AFTER_LEAVING.includes(condition.type)) {
        errors[`conditions.${index}`] = "conditionNotAfterLeaving";
      }
    });
    draft.actions.forEach((action, index) => {
      if (!ACTIONS_AFTER_LEAVING.includes(action.type)) {
        errors[`actions.${index}`] = "notAfterLeaving";
      }
    });
  }
  if (draft.actions.length === 0) errors.actions = "noActions";
  const lastIndex = draft.actions.length - 1;
  let moves = 0;
  draft.actions.forEach((action, index) => {
    if (action.type !== "move_to_project") return;
    moves += 1;
    if (moves > 1) errors[`actions.${index}`] = "oneMoveOnly";
    else if (index !== lastIndex) errors[`actions.${index}`] = "moveMustBeLast";
  });
  draft.actions.forEach((action, index) => {
    const error = actionError(action);
    if (error) errors[`actions.${index}`] ??= error;
  });
  return errors;
}
