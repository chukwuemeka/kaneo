import { eq } from "drizzle-orm";
import db from "../database";
import { instanceBrandingTable } from "../database/schema";
import type { InstanceBrandingKind } from "./kinds";

export async function getBranding(kind: InstanceBrandingKind) {
  const [row] = await db
    .select()
    .from(instanceBrandingTable)
    .where(eq(instanceBrandingTable.kind, kind))
    .limit(1);
  return row ?? null;
}
