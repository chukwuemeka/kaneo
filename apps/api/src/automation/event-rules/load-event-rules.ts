import { and, asc, eq, isNull } from "drizzle-orm";
import db from "../../database";
import {
  automationTable,
  projectTable,
  workspaceTable,
} from "../../database/schema";
import type { EventRule } from "./event-rule-cache";

// Archived projects and workspaces run no rules. Archiving does not
// invalidate the cache, so it takes effect within the cache TTL.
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
    .innerJoin(projectTable, eq(projectTable.id, automationTable.projectId))
    .innerJoin(workspaceTable, eq(workspaceTable.id, projectTable.workspaceId))
    .where(
      and(
        eq(automationTable.projectId, projectId),
        eq(automationTable.kind, "event"),
        eq(automationTable.enabled, true),
        isNull(projectTable.archivedAt),
        isNull(workspaceTable.archivedAt),
      ),
    )
    .orderBy(asc(automationTable.position), asc(automationTable.createdAt));
}
