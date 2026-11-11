import { eq, inArray } from "drizzle-orm";
import type db from "../../database";
import { automationTable } from "../../database/schema";
import {
  type AutomationReferences,
  collectReferences,
} from "./collect-references";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

// Disables the project's automations whose references match `isStale`.
// Re-enabling revalidates them, so a user has to fix the rule first.
async function disableWhere(
  tx: Tx,
  projectId: string,
  isStale: (refs: AutomationReferences) => boolean,
) {
  const rows = await tx
    .select()
    .from(automationTable)
    .where(eq(automationTable.projectId, projectId));
  const ids = rows
    .filter((row) => row.enabled && isStale(collectReferences(row)))
    .map((row) => row.id);
  if (ids.length > 0) {
    await tx
      .update(automationTable)
      .set({ enabled: false })
      .where(inArray(automationTable.id, ids));
  }
  return ids;
}

export function disableAutomationsUsingColumn(
  tx: Tx,
  projectId: string,
  columnId: string,
) {
  return disableWhere(tx, projectId, (refs) => refs.columnIds.has(columnId));
}

// After a project moves workspace, labels, members and sibling projects
// referenced by its automations belong to the old workspace.
export function disableAutomationsUsingWorkspaceIds(tx: Tx, projectId: string) {
  return disableWhere(
    tx,
    projectId,
    (refs) =>
      refs.labelIds.size > 0 ||
      refs.userIds.size > 0 ||
      refs.projectIds.size > 0,
  );
}
