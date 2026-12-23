import type { AutomationActionType } from "./actions";
import type { AutomationConditionType } from "./conditions";
import { AUTOMATION_KINDS, type AutomationKind } from "./triggers";

type ActionInfo = {
  // Automation kinds the action may appear in.
  kinds: readonly AutomationKind[];
  // Sends data outside Kaneo; delivered through a retrying queue.
  outbound: boolean;
};

const ALL_KINDS = AUTOMATION_KINDS;
const taskAction: ActionInfo = { kinds: ALL_KINDS, outbound: false };
const outboundAction: ActionInfo = { kinds: ALL_KINDS, outbound: true };

export const ACTION_REGISTRY: Record<AutomationActionType, ActionInfo> = {
  move_to_column: taskAction,
  set_assignee: taskAction,
  unassign: taskAction,
  set_priority: taskAction,
  set_due_date: taskAction,
  clear_due_date: taskAction,
  add_label: taskAction,
  remove_label: taskAction,
  set_custom_field: taskAction,
  create_subtask: taskAction,
  create_linked_task: taskAction,
  move_to_project: taskAction,
  copy_to_project: taskAction,
  add_members: taskAction,
  add_comment: taskAction,
  log_time: taskAction,
  notify_members: taskAction,
  send_email: outboundAction,
  post_to_channel: outboundAction,
  call_webhook: outboundAction,
  place_in_column: taskAction,
  sort_column: { kinds: ["manual_board"], outbound: false },
};

type ConditionInfo = {
  // Depends on who or what triggered the run, so it only fits event rules.
  eventOnly: boolean;
};

export const CONDITION_REGISTRY: Record<
  AutomationConditionType,
  ConditionInfo
> = {
  column_is: { eventOnly: false },
  column_is_not: { eventOnly: false },
  column_is_final: { eventOnly: false },
  has_label: { eventOnly: false },
  lacks_label: { eventOnly: false },
  assignee_is: { eventOnly: false },
  is_unassigned: { eventOnly: false },
  priority_is: { eventOnly: false },
  due_date_is_set: { eventOnly: false },
  due_date_overdue: { eventOnly: false },
  due_date_within: { eventOnly: false },
  custom_field_equals: { eventOnly: false },
  custom_field_is_empty: { eventOnly: false },
  triggered_by_user: { eventOnly: true },
  not_triggered_by_automation: { eventOnly: true },
};

export const ACTION_TYPES = Object.keys(
  ACTION_REGISTRY,
) as AutomationActionType[];
export const CONDITION_TYPES = Object.keys(
  CONDITION_REGISTRY,
) as AutomationConditionType[];
