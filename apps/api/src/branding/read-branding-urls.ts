import db from "../database";
import { instanceBrandingTable } from "../database/schema";
import { buildBrandingUrl } from "./branding-url";

export type BrandingUrls = {
  logoLight: string | null;
  logoDark: string | null;
  icon: string | null;
};

/** Versioned URLs of the stored images, without reading their bytes. */
export async function readBrandingUrls(): Promise<BrandingUrls> {
  const rows = await db
    .select({
      kind: instanceBrandingTable.kind,
      updatedAt: instanceBrandingTable.updatedAt,
    })
    .from(instanceBrandingTable);
  const url = (kind: (typeof rows)[number]["kind"]) => {
    const row = rows.find((r) => r.kind === kind);
    return row ? buildBrandingUrl(kind, row.updatedAt) : null;
  };
  return {
    logoLight: url("logo_light"),
    logoDark: url("logo_dark"),
    icon: url("icon"),
  };
}
