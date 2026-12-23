import type { ActionType, ConditionType, TriggerEvent } from "./catalog";

// i18n keys under settings:automations for each vocabulary item.
const NS = "settings:automations";

export const TRIGGER_KEYS: Record<TriggerEvent, string> = {
  "task.created": `${NS}.triggers.taskCreated`,
  "task.moved": `${NS}.triggers.taskMoved`,
  "task.project_changed": `${NS}.triggers.projectChanged`,
  "task.status_changed": `${NS}.triggers.taskStatusChanged`,
  "task.assignee_changed": `${NS}.triggers.taskAssigneeChanged`,
  "task.priority_changed": `${NS}.triggers.taskPriorityChanged`,
  "task.due_date_changed": `${NS}.triggers.taskDueDateChanged`,
  "task.label_assigned": `${NS}.triggers.taskLabelAssigned`,
  "task.label_unassigned": `${NS}.triggers.taskLabelUnassigned`,
  "comment.created": `${NS}.triggers.commentCreated`,
  "task-relation.created": `${NS}.triggers.subtaskAdded`,
  integration: `${NS}.triggers.repositoryEvent`,
};

export const CONDITION_KEYS: Record<ConditionType, string> = {
  column_is: `${NS}.conditions.columnIs`,
  column_is_not: `${NS}.conditions.columnIsNot`,
  column_is_final: `${NS}.conditions.columnIsFinal`,
  has_label: `${NS}.conditions.hasLabel`,
  lacks_label: `${NS}.conditions.lacksLabel`,
  assignee_is: `${NS}.conditions.assigneeIs`,
  is_unassigned: `${NS}.conditions.isUnassigned`,
  priority_is: `${NS}.conditions.priorityIs`,
  due_date_is_set: `${NS}.conditions.dueDateSet`,
  due_date_overdue: `${NS}.conditions.isOverdue`,
  due_date_within: `${NS}.conditions.dueWithinLabel`,
  custom_field_equals: `${NS}.conditions.customFieldEqualsLabel`,
  custom_field_is_empty: `${NS}.conditions.customFieldEmptyLabel`,
  triggered_by_user: `${NS}.conditions.triggeredBy`,
  not_triggered_by_automation: `${NS}.conditions.notByAutomation`,
};

export const ACTION_KEYS: Record<ActionType, string> = {
  move_to_column: `${NS}.actions.moveToColumn`,
  set_assignee: `${NS}.actions.setAssignee`,
  unassign: `${NS}.actions.unassign`,
  set_priority: `${NS}.actions.setPriority`,
  set_due_date: `${NS}.actions.setDueDate`,
  clear_due_date: `${NS}.actions.clearDueDate`,
  add_label: `${NS}.actions.addLabel`,
  remove_label: `${NS}.actions.removeLabel`,
  set_custom_field: `${NS}.actions.setCustomFieldLabel`,
  create_subtask: `${NS}.actions.createSubtask`,
  create_linked_task: `${NS}.actions.createLinkedTask`,
  move_to_project: `${NS}.actions.moveToProject`,
  copy_to_project: `${NS}.actions.copyToProject`,
  add_members: `${NS}.actions.addMembers`,
  add_comment: `${NS}.actions.addComment`,
  log_time: `${NS}.actions.logTime`,
  notify_members: `${NS}.actions.notifyMembers`,
  send_email: `${NS}.actions.sendEmail`,
  post_to_channel: `${NS}.actions.postToChannel`,
  call_webhook: `${NS}.actions.callWebhook`,
  sort_column: `${NS}.actions.sortColumn`,
  place_in_column: `${NS}.actions.placeInColumn`,
};
