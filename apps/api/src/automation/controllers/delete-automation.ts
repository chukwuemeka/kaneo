import { eq } from "drizzle-orm";
import db from "../../database";
import { automationTable } from "../../database/schema";
import getAutomation from "./get-automation";

async function deleteAutomation(id: string) {
  const existing = await getAutomation(id);
  await db.delete(automationTable).where(eq(automationTable.id, id));
  return existing;
}

export default deleteAutomation;
