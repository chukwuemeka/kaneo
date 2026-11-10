import { and, eq, inArray } from "drizzle-orm";
import db from "../../../database";
import { workspaceUserTable } from "../../../database/schema";
import createNotification from "../../../notification/controllers/create-notification";
import type { AutomationAction } from "../../definition/actions";
import { renderTemplate } from "../../render-template";
import { type ActionExecutor, SUCCEEDED } from "../types";

type Action = Extract<AutomationAction, { type: "notify_members" }>;

export function notificationRecipients(
  recipients: Action["recipients"],
  assigneeId: string | null,
): string[] {
  const ids = new Set(recipients.userIds);
  if (recipients.assignee && assigneeId) ids.add(assigneeId);
  return [...ids];
}

export const notifyMembers: ActionExecutor<Action> = {
  permissions: () => ({ task: ["update"] }),
  async execute(action, { task, automation, workspaceId, vars }) {
    const candidates = notificationRecipients(action.recipients, task.userId);
    // Recipients are always members of the rule's workspace.
    const userIds = candidates.length
      ? (
          await db
            .select({ userId: workspaceUserTable.userId })
            .from(workspaceUserTable)
            .where(
              and(
                eq(workspaceUserTable.workspaceId, workspaceId),
                inArray(workspaceUserTable.userId, candidates),
              ),
            )
        ).map((row) => row.userId)
      : [];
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
