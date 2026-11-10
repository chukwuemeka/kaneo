import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { automationTable } from "../../database/schema";

async function getAutomation(id: string) {
  const automation = await db.query.automationTable.findFirst({
    where: eq(automationTable.id, id),
  });
  if (!automation) {
    throw new HTTPException(404, { message: "Automation not found" });
  }
  return automation;
}

export default getAutomation;
