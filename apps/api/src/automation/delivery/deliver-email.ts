import { sendNotificationEmail } from "@kaneo/email";
import { and, eq } from "drizzle-orm";
import {
  ProbeTimeoutError,
  withTimeout,
} from "../../admin/system/with-timeout";
import db from "../../database";
import { userTable, workspaceUserTable } from "../../database/schema";
import { canAccessProject } from "../../project-access/can-access-project";
import { DeliveryError } from "./delivery-error";
import type { EmailDeliveryPayload } from "./payloads";
import { smtpFailureCode } from "./smtp-failure-code";

// Well under the one-minute claim lease, so no second worker can claim the
// row while this send may still be running.
export const EMAIL_SEND_TIMEOUT_MS = 20_000;

/**
 * Emails one recipient if they are still a workspace member who can see the
 * project. The address comes from the user table, never from the rule.
 */
export async function deliverEmail(payload: EmailDeliveryPayload) {
  const [member] = await db
    .select({ id: userTable.id, email: userTable.email })
    .from(workspaceUserTable)
    .innerJoin(userTable, eq(userTable.id, workspaceUserTable.userId))
    .where(
      and(
        eq(workspaceUserTable.workspaceId, payload.workspaceId),
        eq(workspaceUserTable.userId, payload.userId),
      ),
    );
  if (!member || !(await canAccessProject(member.id, payload.projectId)))
    return;
  let result: Awaited<ReturnType<typeof sendNotificationEmail>>;
  try {
    result = await withTimeout(
      () =>
        sendNotificationEmail(member.email, payload.subject, {
          title: payload.subject,
          message: payload.body,
          actionUrl: payload.taskUrl,
          breadcrumb: payload.taskTitle,
        }),
      EMAIL_SEND_TIMEOUT_MS,
    );
  } catch (error) {
    // Not retried: the abandoned send may still reach the recipient, and a
    // duplicate is worse than one missing message.
    if (error instanceof ProbeTimeoutError)
      throw new DeliveryError("smtp_timeout");
    throw new DeliveryError(smtpFailureCode(error));
  }
  // SMTP was turned off after the step was queued.
  if (!result.success) throw new DeliveryError("smtp_not_configured");
}
