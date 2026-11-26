import { and, eq, inArray } from "drizzle-orm";
import type db from "../../database";
import { automationTable, projectTable } from "../../database/schema";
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

// Same as `disableWhere`, but across every project in a workspace. Used when a
// deleted or moved target breaks rules that live in other projects.
async function disableInWorkspaceWhere(
  tx: Tx,
  workspaceId: string,
  isStale: (row: typeof automationTable.$inferSelect) => boolean,
) {
  const rows = await tx
    .select({ automation: automationTable })
    .from(automationTable)
    .innerJoin(projectTable, eq(projectTable.id, automationTable.projectId))
    .where(
      and(
        eq(projectTable.workspaceId, workspaceId),
        eq(automationTable.enabled, true),
      ),
    );
  const stale = rows
    .map((row) => row.automation)
    .filter((automation) => isStale(automation));
  if (stale.length > 0) {
    await tx
      .update(automationTable)
      .set({ enabled: false })
      .where(
        inArray(
          automationTable.id,
          stale.map((automation) => automation.id),
        ),
      );
  }
  return stale.map(({ id, projectId }) => ({ id, projectId }));
}

// Rules in other projects whose actions target `projectId`.
export function disableAutomationsTargetingProject(
  tx: Tx,
  workspaceId: string,
  projectId: string,
) {
  return disableInWorkspaceWhere(
    tx,
    workspaceId,
    (automation) =>
      automation.projectId !== projectId &&
      collectReferences(automation).projectIds.has(projectId),
  );
}

// Rules anywhere in the workspace whose move target is `columnId`.
export function disableAutomationsTargetingColumn(
  tx: Tx,
  workspaceId: string,
  columnId: string,
) {
  return disableInWorkspaceWhere(tx, workspaceId, (automation) =>
    collectReferences(automation).targetColumns.has(columnId),
  );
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
