import { asc, eq } from "drizzle-orm";
import db from "../../../database";
import { columnTable } from "../../../database/schema";
import { AutomationStepError } from "../types";

/** Status slug for new tasks: the project's first column. */
export async function firstColumnSlug(projectId: string): Promise<string> {
  const [column] = await db
    .select({ slug: columnTable.slug })
    .from(columnTable)
    .where(eq(columnTable.projectId, projectId))
    .orderBy(asc(columnTable.position))
    .limit(1);
  if (!column) throw new AutomationStepError("The project has no columns");
  return column.slug;
}
