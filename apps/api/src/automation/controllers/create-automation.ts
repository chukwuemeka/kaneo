import { eq, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { automationTable } from "../../database/schema";
import { parseDefinition } from "../parse-definition";
import { validateReferences } from "../references/validate-references";

async function createAutomation({
  projectId,
  workspaceId,
  userId,
  name,
  enabled,
  definition: input,
}: {
  projectId: string;
  workspaceId: string;
  userId: string | null;
  name: string;
  enabled?: boolean;
  definition: { trigger: unknown; conditions?: unknown; actions: unknown };
}) {
  const definition = parseDefinition(input);
  await validateReferences(definition, { projectId, workspaceId });

  const [row] = await db
    .select({
      next: sql<number>`coalesce(max(${automationTable.position}) + 1, 0)`,
    })
    .from(automationTable)
    .where(eq(automationTable.projectId, projectId));

  const [created] = await db
    .insert(automationTable)
    .values({
      projectId,
      name,
      enabled: enabled ?? true,
      kind: definition.trigger.kind,
      position: Number(row?.next ?? 0),
      trigger: definition.trigger,
      conditions: definition.conditions,
      actions: definition.actions,
      createdBy: userId,
    })
    .returning();

  if (!created) {
    throw new HTTPException(500, { message: "Failed to create automation" });
  }
  return created;
}

export default createAutomation;
