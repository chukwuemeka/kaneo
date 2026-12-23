import { eq } from "drizzle-orm";
import db from "../../database";
import { instanceBrandingTable } from "../../database/schema";
import type { InstanceBrandingKind } from "../../branding/kinds";
import type { AdminAuditRequest } from "../audit/admin-audit-request";
import { recordAdminAction } from "../audit/record-admin-action";

/** Remove the image for `kind`; succeeds when there was none. */
async function removeBranding(
  kind: InstanceBrandingKind,
  audit: AdminAuditRequest,
) {
  return db.transaction(async (tx) => {
    const deleted = await tx
      .delete(instanceBrandingTable)
      .where(eq(instanceBrandingTable.kind, kind))
      .returning({ kind: instanceBrandingTable.kind });
    if (deleted.length === 0) return { removed: false };
    await recordAdminAction(
      {
        ...audit,
        action: "instance.branding_removed",
        targetType: "instance",
        targetId: null,
        targetLabel: kind,
        metadata: { kind },
      },
      tx,
    );
    return { removed: true };
  });
}

export default removeBranding;
