import { and, asc, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { columnTable, projectTable } from "../../database/schema";
import { assertProjectAccess } from "../../project-access/assert-project-access";

export type CopyDestination = {
  projectId: string;
  column: { id: string; slug: string };
};

// A project from another workspace is reported as missing, never as forbidden,
// so its existence is not revealed.
export async function resolveCopyDestination({
  workspaceId,
  projectId,
  columnId,
  currentUserId,
}: {
  workspaceId: string;
  projectId: string;
  columnId?: string;
  currentUserId: string;
}): Promise<CopyDestination> {
  const [project] = await db
    .select({ id: projectTable.id })
    .from(projectTable)
    .where(
      and(
        eq(projectTable.id, projectId),
        eq(projectTable.workspaceId, workspaceId),
      ),
    )
    .limit(1);
  if (!project) {
    throw new HTTPException(404, { message: "Project not found" });
  }

  await assertProjectAccess(currentUserId, projectId);

  const columns = await db
    .select({ id: columnTable.id, slug: columnTable.slug })
    .from(columnTable)
    .where(eq(columnTable.projectId, projectId))
    .orderBy(asc(columnTable.position));

  if (!columns.length) {
    throw new HTTPException(400, {
      message: "Destination project does not have a workflow",
    });
  }

  const [first] = columns;
  if (!columnId && first) return { projectId, column: first };

  const column = columns.find(({ id }) => id === columnId);
  if (!column) {
    throw new HTTPException(400, {
      message: "Column does not belong to the destination project",
    });
  }
  return { projectId, column };
}
