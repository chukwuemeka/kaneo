import { sendNotificationEmail } from "@kaneo/email";
import { and, eq, inArray } from "drizzle-orm";
import db from "../../database";
import { userTable, workspaceUserTable } from "../../database/schema";
import { canAccessProject } from "../../project-access/can-access-project";
import { DeliveryError } from "./delivery-error";
import type { EmailDeliveryPayload } from "./payloads";

/**
 * Emails each recipient who is still a workspace member who can see the
 * project. Addresses come from the user table, never from the rule.
 */
export async function deliverEmail(payload: EmailDeliveryPayload) {
  if (payload.userIds.length === 0) return;
  const members = await db
    .select({ id: userTable.id, email: userTable.email })
    .from(workspaceUserTable)
    .innerJoin(userTable, eq(userTable.id, workspaceUserTable.userId))
    .where(
      and(
        eq(workspaceUserTable.workspaceId, payload.workspaceId),
        inArray(workspaceUserTable.userId, payload.userIds),
      ),
    );
  for (const member of members) {
    if (!(await canAccessProject(member.id, payload.projectId))) continue;
    const result = await sendNotificationEmail(member.email, payload.subject, {
      title: payload.subject,
      message: payload.body,
      actionUrl: payload.taskUrl,
      breadcrumb: payload.taskTitle,
    }).catch(() => {
      throw new DeliveryError("network");
    });
    // SMTP was turned off after the step was queued.
    if (!result.success) throw new DeliveryError("smtp_not_configured");
  }
}
