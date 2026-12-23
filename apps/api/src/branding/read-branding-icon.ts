import { eq } from "drizzle-orm";
import db from "../database";
import { instanceBrandingTable } from "../database/schema";

/** The icon's type and version, without its bytes. */
export async function readBrandingIcon() {
  const [row] = await db
    .select({
      mimeType: instanceBrandingTable.mimeType,
      updatedAt: instanceBrandingTable.updatedAt,
    })
    .from(instanceBrandingTable)
    .where(eq(instanceBrandingTable.kind, "icon"))
    .limit(1);
  return row ?? null;
}
