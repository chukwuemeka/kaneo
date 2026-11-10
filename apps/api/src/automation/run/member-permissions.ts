import { and, eq, inArray } from "drizzle-orm";
import db, { schema } from "../../database";
import { hasInstanceAdminRole } from "../../utils/instance-admin-role";
import {
  type PermissionMap,
  rolesAllow,
  satisfies,
} from "../../utils/role-permissions";
import { splitRoles } from "../../utils/split-roles";

export type PermissionCheck = (permissions: PermissionMap) => boolean;

/**
 * The same rules as `requireWorkspacePermission`, for a member outside a
 * request: API key scope first, then instance admin, then workspace roles.
 */
export async function memberPermissionChecker(
  workspaceId: string,
  userId: string,
  apiKeyPermissions?: PermissionMap | null,
): Promise<PermissionCheck> {
  const [user] = await db
    .select({ role: schema.userTable.role })
    .from(schema.userTable)
    .where(eq(schema.userTable.id, userId))
    .limit(1);
  const isAdmin = hasInstanceAdminRole(user?.role);

  const [member] = await db
    .select({ role: schema.workspaceUserTable.role })
    .from(schema.workspaceUserTable)
    .where(
      and(
        eq(schema.workspaceUserTable.workspaceId, workspaceId),
        eq(schema.workspaceUserTable.userId, userId),
      ),
    )
    .limit(1);
  const roles = splitRoles(member?.role);
  const stored =
    roles.length === 0
      ? []
      : await db
          .select({
            role: schema.workspaceRoleTable.role,
            permission: schema.workspaceRoleTable.permission,
          })
          .from(schema.workspaceRoleTable)
          .where(
            and(
              eq(schema.workspaceRoleTable.workspaceId, workspaceId),
              inArray(schema.workspaceRoleTable.role, roles),
            ),
          );

  return (permissions) => {
    if (apiKeyPermissions && !satisfies(apiKeyPermissions, permissions))
      return false;
    return isAdmin || rolesAllow(roles, stored, permissions);
  };
}
