import { eq } from "drizzle-orm";
import db from "../../database";
import { automationTable } from "../../database/schema";
import { publishAutomationChanged } from "../publish-automation-changed";
import getAutomation from "./get-automation";

async function deleteAutomation(id: string) {
  const existing = await getAutomation(id);
  await db.delete(automationTable).where(eq(automationTable.id, id));
  await publishAutomationChanged(existing.projectId);
  return existing;
}

export default deleteAutomation;
