import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { automationTable } from "../../database/schema";
import type { PermissionMap } from "../../utils/role-permissions";
import { firstDeniedAction, memberPermissionChecker } from "../run";

type LoadInput = {
  automationId: string;
  workspaceId: string;
  userId: string;
  apiKeyPermissions?: PermissionMap | null;
};

/**
 * A button the member may run: it exists, is a card or board button, is
 * turned on, and every step passes the member's own permissions.
 */
export async function loadRunnableButton(input: LoadInput) {
  const automation = await db.query.automationTable.findFirst({
    where: eq(automationTable.id, input.automationId),
  });
  if (!automation)
    throw new HTTPException(404, { message: "Automation not found" });
  if (automation.kind !== "manual_card" && automation.kind !== "manual_board")
    throw new HTTPException(400, {
      message: "Only card and board buttons can be run",
    });
  if (!automation.enabled)
    throw new HTTPException(400, { message: "This button is turned off" });

  const can = await memberPermissionChecker(
    input.workspaceId,
    input.userId,
    input.apiKeyPermissions,
  );
  const denied = firstDeniedAction(automation.actions, can);
  if (denied !== -1)
    throw new HTTPException(403, {
      message: `You can't run step ${denied + 1} of this button`,
    });
  return automation;
}
