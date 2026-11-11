import { and, asc, eq, inArray } from "drizzle-orm";
import db from "../../database";
import { automationTable } from "../../database/schema";
import type { PermissionMap } from "../../utils/role-permissions";
import { memberPermissionChecker } from "../run";
import { executorFor } from "../run/executors";
import { type ButtonState, buttonState } from "./button-state";

/** Whether the member can click each card and board button in the project. */
export async function listButtonStates(input: {
  projectId: string;
  workspaceId: string;
  userId: string;
  apiKeyPermissions?: PermissionMap | null;
}): Promise<ButtonState[]> {
  const buttons = await db
    .select({
      id: automationTable.id,
      enabled: automationTable.enabled,
      actions: automationTable.actions,
    })
    .from(automationTable)
    .where(
      and(
        eq(automationTable.projectId, input.projectId),
        inArray(automationTable.kind, ["manual_card", "manual_board"]),
      ),
    )
    .orderBy(asc(automationTable.position), asc(automationTable.createdAt));
  if (buttons.length === 0) return [];
  const can = await memberPermissionChecker(
    input.workspaceId,
    input.userId,
    input.apiKeyPermissions,
  );
  return buttons.map((button) =>
    buttonState(button, can, (action) => executorFor(action) !== undefined),
  );
}
