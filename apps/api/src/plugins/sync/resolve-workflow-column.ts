import { asc, eq } from "drizzle-orm";
import { findIntegrationMoveColumnId } from "../../automation/integration-move-column";
import db from "../../database";
import { columnTable } from "../../database/schema";

export type WorkflowIntegrationType = "github" | "gitlab" | "gitea" | "tangled";

export type WorkflowResolutionDb = Pick<typeof db, "select">;

/**
 * Resolves the target column slug for a workflow automation event.
 * When no matching rule exists and `fallbackStatus` is `null` ("Don't move"),
 * returns `null` instead of falling back to another column.
 */
export async function resolveWorkflowColumnSlug(
  projectId: string,
  integrationType: WorkflowIntegrationType,
  eventType: string,
  fallbackStatus: string,
  database?: WorkflowResolutionDb,
): Promise<string>;
export async function resolveWorkflowColumnSlug(
  projectId: string,
  integrationType: WorkflowIntegrationType,
  eventType: string,
  fallbackStatus: string | null,
  database?: WorkflowResolutionDb,
): Promise<string | null>;
export async function resolveWorkflowColumnSlug(
  projectId: string,
  integrationType: WorkflowIntegrationType,
  eventType: string,
  fallbackStatus: string | null,
  database: WorkflowResolutionDb = db,
): Promise<string | null> {
  const projectColumns = await database
    .select({
      id: columnTable.id,
      slug: columnTable.slug,
    })
    .from(columnTable)
    .where(eq(columnTable.projectId, projectId))
    .orderBy(asc(columnTable.position));

  if (projectColumns.length === 0) {
    return fallbackStatus;
  }

  const ruleColumnId = await findIntegrationMoveColumnId(
    database,
    projectId,
    integrationType,
    eventType,
    new Set(projectColumns.map((column) => column.id)),
  );

  if (ruleColumnId) {
    const mappedColumn = projectColumns.find(
      (column) => column.id === ruleColumnId,
    );
    if (mappedColumn) {
      return mappedColumn.slug;
    }
  }

  if (fallbackStatus === null) {
    return null;
  }

  const fallbackColumn = projectColumns.find(
    (column) => column.slug === fallbackStatus,
  );
  if (fallbackColumn) {
    return fallbackColumn.slug;
  }

  return projectColumns[0]?.slug ?? fallbackStatus;
}
