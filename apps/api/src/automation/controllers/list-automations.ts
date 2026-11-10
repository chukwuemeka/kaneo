import { and, asc, eq } from "drizzle-orm";
import db from "../../database";
import { automationTable } from "../../database/schema";
import type { AutomationKind } from "../definition/triggers";

async function listAutomations(projectId: string, kind?: AutomationKind) {
  return db
    .select()
    .from(automationTable)
    .where(
      and(
        eq(automationTable.projectId, projectId),
        kind ? eq(automationTable.kind, kind) : undefined,
      ),
    )
    .orderBy(asc(automationTable.position), asc(automationTable.createdAt));
}

export default listAutomations;
