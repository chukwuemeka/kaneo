import { isSmtpConfigured } from "@kaneo/email";
import type { AutomationAction } from "../../definition/actions";
import { enqueueDelivery } from "../../delivery/enqueue-delivery";
import { renderTemplate } from "../../render-template";
import { type ActionExecutor, SUCCEEDED } from "../types";
import { memberRecipients } from "./member-recipients";

type Action = Extract<AutomationAction, { type: "send_email" }>;

export const SMTP_NOT_CONFIGURED =
  "Email is not configured on this instance (set the SMTP settings)";

// Queued, so the run never waits on SMTP. The email template escapes the
// rendered text, so values are substituted as they are.
export const sendEmail: ActionExecutor<Action> = {
  permissions: () => ({ task: ["update"] }),
  async execute(
    action,
    { task, automation, workspaceId, vars, commentContent },
  ) {
    if (!isSmtpConfigured())
      return { status: "skipped", reason: SMTP_NOT_CONFIGURED };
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
      return { status: "skipped", reason: "No one to email" };
    const subject = renderTemplate(action.subjectTemplate, vars);
    const body = renderTemplate(action.bodyTemplate, vars);
    for (const userId of userIds)
      await enqueueDelivery(automation.id, {
        kind: "email",
        payload: {
          userId,
          workspaceId,
          projectId: task.projectId,
          subject,
          body,
          taskTitle: task.title,
          taskUrl: vars.task.url,
        },
      });
    return SUCCEEDED;
  },
};
