import db from "../database";
import { instanceBrandingTable } from "../database/schema";
import { buildBrandingUrl } from "./branding-url";
import type { InstanceBrandingKind } from "./kinds";

export type BrandingUrls = {
  logoLight: string | null;
  logoDark: string | null;
  icon: string | null;
};

/** When each stored image last changed, without reading its bytes. */
export async function readBrandingUpdates() {
  const rows = await db
    .select({
      kind: instanceBrandingTable.kind,
      updatedAt: instanceBrandingTable.updatedAt,
    })
    .from(instanceBrandingTable);
  const updates: Partial<Record<InstanceBrandingKind, Date>> = {};
  for (const row of rows) updates[row.kind] = row.updatedAt;
  return updates;
}

/** Versioned URLs of the stored images. */
export async function readBrandingUrls(): Promise<BrandingUrls> {
  const updates = await readBrandingUpdates();
  const url = (kind: InstanceBrandingKind) => {
    const updatedAt = updates[kind];
    return updatedAt ? buildBrandingUrl(kind, updatedAt) : null;
  };
  return {
    logoLight: url("logo_light"),
    logoDark: url("logo_dark"),
    icon: url("icon"),
  };
}
