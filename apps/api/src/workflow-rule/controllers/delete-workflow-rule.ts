import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { publishAutomationChanged } from "../../automation/publish-automation-changed";
import db from "../../database";
import { automationTable } from "../../database/schema";
import { toWorkflowRuleRow } from "./workflow-rule-automations";

async function deleteWorkflowRule(id: string) {
  const existing = await db.query.automationTable.findFirst({
    where: eq(automationTable.id, id),
  });
  const row = existing && toWorkflowRuleRow(existing);

  // Only integration move rules are reachable through the old route.
  if (!row) {
    throw new HTTPException(404, { message: "Workflow rule not found" });
  }

  await db.delete(automationTable).where(eq(automationTable.id, id));

  await publishAutomationChanged(row.projectId);
  return row;
}

export default deleteWorkflowRule;
