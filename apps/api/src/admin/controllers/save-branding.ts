import db from "../../database";
import { instanceBrandingTable } from "../../database/schema";
import { buildBrandingUrl } from "../../branding/branding-url";
import type { decodeBrandingUpload } from "../../branding/decode-branding-upload";
import type { InstanceBrandingKind } from "../../branding/kinds";
import type { AdminAuditRequest } from "../audit/admin-audit-request";
import { recordAdminAction } from "../audit/record-admin-action";

/** Store or replace the image for `kind` with an already validated upload. */
async function saveBranding(
  kind: InstanceBrandingKind,
  { mimeType, bytes }: ReturnType<typeof decodeBrandingUpload>,
  audit: AdminAuditRequest,
) {
  return db.transaction(async (tx) => {
    const [saved] = await tx
      .insert(instanceBrandingTable)
      .values({ kind, mimeType, size: bytes.length, data: bytes })
      .onConflictDoUpdate({
        target: instanceBrandingTable.kind,
        set: {
          mimeType,
          size: bytes.length,
          data: bytes,
          updatedAt: new Date(),
        },
      })
      .returning({ updatedAt: instanceBrandingTable.updatedAt });
    if (!saved) throw new Error("Failed to store image");
    await recordAdminAction(
      {
        ...audit,
        action: "instance.branding_updated",
        targetType: "instance",
        targetId: null,
        targetLabel: kind,
        metadata: { kind, size: bytes.length },
      },
      tx,
    );
    return {
      kind,
      url: buildBrandingUrl(kind, saved.updatedAt),
      size: bytes.length,
    };
  });
}

export default saveBranding;
