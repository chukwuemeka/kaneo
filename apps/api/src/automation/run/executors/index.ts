import type {
  AutomationAction,
  AutomationActionType,
} from "../../definition/actions";
import type { ActionExecutor } from "../types";
import { addComment } from "./add-comment";
import { addLabel } from "./add-label";
import { callWebhook } from "./call-webhook";
import { clearDueDate } from "./clear-due-date";
import { createLinkedTask } from "./create-linked-task";
import { createSubtask } from "./create-subtask";
import { logTime } from "./log-time";
import { moveToColumn } from "./move-to-column";
import { addMembers } from "./add-members";
import { copyToProject } from "./copy-to-project";
import { moveToProject } from "./move-to-project";
import { notifyMembers } from "./notify-members";
import { placeInColumn } from "./place-in-column";
import { postToChannel } from "./post-to-channel";
import { removeLabel } from "./remove-label";
import { sendEmail } from "./send-email";
import { setAssignee } from "./set-assignee";
import { setCustomField } from "./set-custom-field";
import { setDueDate } from "./set-due-date";
import { setPriority } from "./set-priority";
import { sortColumn } from "./sort-column";
import { unassign } from "./unassign";

type ExecutorMap = {
  [T in AutomationActionType]?: ActionExecutor<
    Extract<AutomationAction, { type: T }>
  >;
};

const EXECUTORS: ExecutorMap = {
  move_to_column: moveToColumn,
  move_to_project: moveToProject,
  copy_to_project: copyToProject,
  add_members: addMembers,
  set_assignee: setAssignee,
  unassign,
  set_priority: setPriority,
  set_due_date: setDueDate,
  clear_due_date: clearDueDate,
  add_label: addLabel,
  remove_label: removeLabel,
  set_custom_field: setCustomField,
  create_subtask: createSubtask,
  create_linked_task: createLinkedTask,
  add_comment: addComment,
  log_time: logTime,
  notify_members: notifyMembers,
  sort_column: sortColumn,
  place_in_column: placeInColumn,
  send_email: sendEmail,
  post_to_channel: postToChannel,
  call_webhook: callWebhook,
};

export function executorFor(
  action: AutomationAction,
): ActionExecutor | undefined {
  return EXECUTORS[action.type] as ActionExecutor | undefined;
}
