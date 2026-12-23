import { and, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { sortColumns } from "../../automation/sort/sort-columns";
import db from "../../database";
import { columnTable, customFieldDefinitionTable } from "../../database/schema";
import type { z } from "../../openapi";
import type { sortColumnBody } from "../schema";

async function sortColumn(
  id: string,
  body: z.infer<typeof sortColumnBody>,
  userId: string,
) {
  const [column] = await db
    .select({ projectId: columnTable.projectId })
    .from(columnTable)
    .where(eq(columnTable.id, id))
    .limit(1);
  if (!column) throw new HTTPException(404, { message: "Column not found" });

  if (body.by === "custom_field") {
    const [field] = await db
      .select({ type: customFieldDefinitionTable.type })
      .from(customFieldDefinitionTable)
      .where(
        and(
          eq(customFieldDefinitionTable.id, body.fieldId ?? ""),
          eq(customFieldDefinitionTable.projectId, column.projectId),
        ),
      )
      .limit(1);
    if (field?.type !== "number")
      throw new HTTPException(400, {
        message: "fieldId must be a number custom field of this project",
      });
  }

  const moved = await sortColumns(
    {
      projectId: column.projectId,
      columnId: id,
      by: body.by,
      direction: body.direction,
      fieldId: body.fieldId,
    },
    userId,
  );
  return { tasks: moved.map(({ id, position }) => ({ id, position })) };
}

export default sortColumn;
