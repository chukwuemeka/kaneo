import { and, asc, eq } from "drizzle-orm";
import db from "../../database";
import { automationTable } from "../../database/schema";
import type { EventRule } from "./event-rule-cache";

export async function loadEventRules(projectId: string): Promise<EventRule[]> {
  return db
    .select({
      id: automationTable.id,
      projectId: automationTable.projectId,
      name: automationTable.name,
      kind: automationTable.kind,
      trigger: automationTable.trigger,
      conditions: automationTable.conditions,
      actions: automationTable.actions,
      createdBy: automationTable.createdBy,
    })
    .from(automationTable)
    .where(
      and(
        eq(automationTable.projectId, projectId),
        eq(automationTable.kind, "event"),
        eq(automationTable.enabled, true),
      ),
    )
    .orderBy(asc(automationTable.position), asc(automationTable.createdAt));
}
