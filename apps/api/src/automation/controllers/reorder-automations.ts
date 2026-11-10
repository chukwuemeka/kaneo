import { and, asc, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { automationTable } from "../../database/schema";
import { publishAutomationChanged } from "../publish-automation-changed";

async function reorderAutomations(
  projectId: string,
  automations: Array<{ id: string; position: number }>,
) {
  const reordered = await db.transaction(async (tx) => {
    // Sorted by id so concurrent reorders lock rows in the same order.
    for (const item of [...automations].sort((a, b) =>
      a.id.localeCompare(b.id),
    )) {
      const [updated] = await tx
        .update(automationTable)
        .set({ position: item.position })
        .where(
          and(
            eq(automationTable.id, item.id),
            eq(automationTable.projectId, projectId),
          ),
        )
        .returning({ id: automationTable.id });

      if (!updated) {
        throw new HTTPException(400, {
          message: `Automation ${item.id} does not belong to this project`,
        });
      }
    }

    return tx
      .select()
      .from(automationTable)
      .where(eq(automationTable.projectId, projectId))
      .orderBy(asc(automationTable.position), asc(automationTable.createdAt));
  });
  await publishAutomationChanged(projectId);
  return reordered;
}

export default reorderAutomations;
