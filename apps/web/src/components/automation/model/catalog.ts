import type {
  AutomationAction,
  AutomationCondition,
  AutomationKind,
  AutomationTrigger,
} from "@/fetchers/automation/types";

export type ActionType = AutomationAction["type"];
export type ConditionType = AutomationCondition["type"];

export const AUTOMATION_KINDS: AutomationKind[] = [
  "event",
  "manual_card",
  "manual_board",
  "due_relative",
];

export const PRIORITIES = [
  "no-priority",
  "low",
  "medium",
  "high",
  "urgent",
] as const;
export type Priority = (typeof PRIORITIES)[number];

// "integration" stands for every repository event; the rest are task events.
export const TRIGGER_EVENTS = [
  "task.created",
  "task.moved",
  "task.project_changed",
  "task.status_changed",
  "task.assignee_changed",
  "task.priority_changed",
  "task.due_date_changed",
  "task.label_assigned",
  "task.label_unassigned",
  "comment.created",
  "task-relation.created",
  "integration",
] as const;
export type TriggerEvent = (typeof TRIGGER_EVENTS)[number];

export const INTEGRATION_EVENTS = [
  "branch_push",
  "pr_opened",
  "pr_merged",
  "issue_opened",
  "issue_closed",
  "issue_reopened",
] as const;

export const CONDITION_TYPES: ConditionType[] = [
  "column_is",
  "column_is_not",
  "column_is_final",
  "has_label",
  "lacks_label",
  "assignee_is",
  "is_unassigned",
  "priority_is",
  "due_date_is_set",
  "due_date_overdue",
  "due_date_within",
  "custom_field_equals",
  "custom_field_is_empty",
  "triggered_by_user",
  "not_triggered_by_automation",
];

const EVENT_ONLY_CONDITIONS = new Set<ConditionType>([
  "triggered_by_user",
  "not_triggered_by_automation",
]);

export const ACTION_TYPES: ActionType[] = [
  "move_to_column",
  "set_assignee",
  "unassign",
  "add_members",
  "set_priority",
  "set_due_date",
  "clear_due_date",
  "add_label",
  "remove_label",
  "set_custom_field",
  "create_subtask",
  "create_linked_task",
  "move_to_project",
  "copy_to_project",
  "add_comment",
  "log_time",
  "notify_members",
  "send_email",
  "post_to_channel",
  "call_webhook",
  "sort_column",
  "place_in_column",
];

// After a task has left the project, only these steps can still run: the task
// is gone, so nothing can read or change it, but messages and webhooks work.
export const ACTIONS_AFTER_LEAVING: ActionType[] = [
  "add_comment",
  "notify_members",
  "send_email",
  "post_to_channel",
  "call_webhook",
];

export const CONDITIONS_BLOCKED_AFTER_LEAVING: ConditionType[] = [
  "column_is",
  "column_is_not",
  "column_is_final",
  "custom_field_equals",
  "custom_field_is_empty",
];

export function isLeavingTrigger(trigger: AutomationTrigger) {
  return (
    trigger.kind === "event" &&
    trigger.event === "task.project_changed" &&
    trigger.direction === "left"
  );
}

// Forge sync applies only an integration rule's column move, so the API
// rejects conditions and other actions on those rules.
export function isIntegrationTrigger(trigger: AutomationTrigger) {
  return trigger.kind === "event" && trigger.event === "integration";
}

export function conditionTypesFor(trigger: AutomationTrigger) {
  if (isIntegrationTrigger(trigger)) return [];
  const kind = trigger.kind;
  const leaving = isLeavingTrigger(trigger);
  return CONDITION_TYPES.filter(
    (type) =>
      (kind === "event" || !EVENT_ONLY_CONDITIONS.has(type)) &&
      !(leaving && CONDITIONS_BLOCKED_AFTER_LEAVING.includes(type)),
  );
}

export function actionTypesFor(trigger: AutomationTrigger) {
  if (isIntegrationTrigger(trigger)) return ["move_to_column"] as ActionType[];
  if (isLeavingTrigger(trigger)) return ACTIONS_AFTER_LEAVING;
  const kind = trigger.kind;
  return ACTION_TYPES.filter(
    (type) => type !== "sort_column" || kind === "manual_board",
  );
}

// The task leaves the rule's project, so no step can run after a move.
export function canAddActionAfter(actions: AutomationAction[]) {
  return actions.at(-1)?.type !== "move_to_project";
}

export function emptyTrigger(kind: AutomationKind): AutomationTrigger {
  switch (kind) {
    case "event":
      return { kind: "event", event: "task.moved" };
    case "manual_card":
      return { kind: "manual_card" };
    case "manual_board":
      return { kind: "manual_board" };
    case "due_relative":
      return { kind: "due_relative", offset: "-1d" };
  }
}

// Drops what the new trigger cannot hold, e.g. conditions on an
// integration rule.
export function pruneForTrigger<
  T extends {
    trigger: AutomationTrigger;
    conditions: AutomationCondition[];
    actions: AutomationAction[];
  },
>(draft: T): T {
  const conditions = new Set(conditionTypesFor(draft.trigger));
  const actions = new Set(actionTypesFor(draft.trigger));
  return {
    ...draft,
    conditions: draft.conditions.filter((item) => conditions.has(item.type)),
    actions: draft.actions.filter((item) => actions.has(item.type)),
  };
}

// Values the user must still pick start empty; validation points at them.
export function defaultCondition(type: ConditionType): AutomationCondition {
  switch (type) {
    case "column_is":
    case "column_is_not":
      return { type, columnIds: [] };
    case "column_is_final":
      return { type, value: true };
    case "has_label":
    case "lacks_label":
      return { type, labelId: "" };
    case "assignee_is":
    case "triggered_by_user":
      return { type, userIds: [] };
    case "priority_is":
      return { type, priorities: [] };
    case "due_date_within":
      return { type, days: 3 };
    case "custom_field_equals":
      return { type, fieldId: "", value: "" };
    case "custom_field_is_empty":
      return { type, fieldId: "" };
    case "is_unassigned":
    case "due_date_is_set":
    case "due_date_overdue":
    case "not_triggered_by_automation":
      return { type };
  }
}

const noRecipients = {
  assignee: false,
  originator: false,
  mentioned: false,
  userIds: [],
};

export function defaultAction(type: ActionType): AutomationAction {
  switch (type) {
    case "move_to_column":
      return { type, columnId: "" };
    case "set_assignee":
      return { type, assignee: { kind: "user", userId: "" } };
    case "set_priority":
      return { type, priority: "high" };
    case "set_due_date":
      return { type, due: { mode: "relative", offset: "+1d", from: "now" } };
    case "add_label":
    case "remove_label":
      return { type, labelId: "" };
    case "set_custom_field":
      return { type, fieldId: "", value: "" };
    case "create_subtask":
      return { type, titleTemplate: "" };
    case "create_linked_task":
      return { type, titleTemplate: "", relationType: "related" };
    case "move_to_project":
      return { type, targetProjectId: "" };
    case "copy_to_project":
      return { type, projectId: "" };
    case "add_members":
      return { type, users: [] };
    case "add_comment":
      return { type, template: "" };
    case "log_time":
      return { type, durationMinutes: 30 };
    case "notify_members":
      return { type, recipients: noRecipients, messageTemplate: "" };
    case "send_email":
      return {
        type,
        recipients: noRecipients,
        subjectTemplate: "",
        bodyTemplate: "",
      };
    case "post_to_channel":
      return { type, integrationId: "", messageTemplate: "" };
    case "call_webhook":
      return { type, url: "" };
    case "sort_column":
      return { type, by: "due_date", direction: "asc" };
    case "place_in_column":
      return { type, placement: "top" };
    case "unassign":
    case "clear_due_date":
      return { type };
  }
}
