import { z } from "../../../openapi";
import { addMembersActionSchema } from "./add-members";
import { addCommentActionSchema } from "./add-comment";
import { addLabelActionSchema } from "./add-label";
import { callWebhookActionSchema } from "./call-webhook";
import { clearDueDateActionSchema } from "./clear-due-date";
import { copyToProjectActionSchema } from "./copy-to-project";
import { createLinkedTaskActionSchema } from "./create-linked-task";
import { createSubtaskActionSchema } from "./create-subtask";
import { logTimeActionSchema } from "./log-time";
import { moveToColumnActionSchema } from "./move-to-column";
import { moveToProjectActionSchema } from "./move-to-project";
import { notifyMembersActionSchema } from "./notify-members";
import { placeInColumnActionSchema } from "./place-in-column";
import { postToChannelActionSchema } from "./post-to-channel";
import { removeLabelActionSchema } from "./remove-label";
import { sendEmailActionSchema } from "./send-email";
import { setAssigneeActionSchema } from "./set-assignee";
import { setCustomFieldActionSchema } from "./set-custom-field";
import { setDueDateActionSchema } from "./set-due-date";
import { setPriorityActionSchema } from "./set-priority";
import { sortColumnActionSchema } from "./sort-column";
import { unassignActionSchema } from "./unassign";

export const actionSchemas = [
  moveToColumnActionSchema,
  setAssigneeActionSchema,
  unassignActionSchema,
  setPriorityActionSchema,
  setDueDateActionSchema,
  clearDueDateActionSchema,
  addLabelActionSchema,
  removeLabelActionSchema,
  setCustomFieldActionSchema,
  createSubtaskActionSchema,
  createLinkedTaskActionSchema,
  moveToProjectActionSchema,
  copyToProjectActionSchema,
  addMembersActionSchema,
  addCommentActionSchema,
  logTimeActionSchema,
  notifyMembersActionSchema,
  sendEmailActionSchema,
  postToChannelActionSchema,
  callWebhookActionSchema,
  sortColumnActionSchema,
  placeInColumnActionSchema,
] as const;

export const actionSchema = z.discriminatedUnion("type", actionSchemas);

// Actions run in order; the first failure stops the run.
export const actionsSchema = z.array(actionSchema).min(1).max(20);

export type AutomationAction = z.infer<typeof actionSchema>;
export type AutomationActionType = AutomationAction["type"];
