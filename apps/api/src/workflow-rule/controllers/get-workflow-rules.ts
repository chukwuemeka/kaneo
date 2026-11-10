import { eq } from "drizzle-orm";
import db from "../../database";
import { columnTable } from "../../database/schema";
import {
  findIntegrationRules,
  toWorkflowRuleRow,
} from "./workflow-rule-automations";

async function getWorkflowRules(projectId: string) {
  const [rules, columns] = await Promise.all([
    findIntegrationRules(projectId),
    db
      .select({
        id: columnTable.id,
        name: columnTable.name,
        slug: columnTable.slug,
      })
      .from(columnTable)
      .where(eq(columnTable.projectId, projectId)),
  ]);
  const columnById = new Map(columns.map((column) => [column.id, column]));

  return rules.flatMap((automation) => {
    const row = toWorkflowRuleRow(automation);
    if (!row) return [];
    const column = columnById.get(row.columnId);
    return [
      {
        ...row,
        columnName: column?.name ?? null,
        columnSlug: column?.slug ?? null,
      },
    ];
  });
}

export default getWorkflowRules;
