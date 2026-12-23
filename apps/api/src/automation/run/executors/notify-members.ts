import createNotification from "../../../notification/controllers/create-notification";
import type { AutomationAction } from "../../definition/actions";
import { renderTemplate } from "../../render-template";
import { type ActionExecutor, SUCCEEDED } from "../types";
import { memberRecipients } from "./member-recipients";

type Action = Extract<AutomationAction, { type: "notify_members" }>;

export const notifyMembers: ActionExecutor<Action> = {
  permissions: () => ({ task: ["update"] }),
  async execute(
    action,
    { task, automation, workspaceId, vars, commentContent },
  ) {
    // Recipients are always members of the rule's workspace.
    const userIds = await memberRecipients(
      action.recipients,
      {
        assigneeId: task.userId,
        createdBy: task.createdBy,
        commentContent,
      },
      workspaceId,
    );
    if (userIds.length === 0)
      return { status: "skipped", reason: "No one to notify" };

    const message = renderTemplate(action.messageTemplate, vars);
    // createNotification drops recipients who can't see the task, so a
    // removed member or a private project never leaks the message.
    for (const userId of userIds)
      await createNotification({
        userId,
        type: "automation_message",
        title: task.title,
        content: message,
        eventData: {
          taskTitle: task.title,
          automationName: automation.name,
          projectId: task.projectId,
          workspaceId,
        },
        resourceId: task.id,
        resourceType: "task",
      });
    return SUCCEEDED;
  },
};
