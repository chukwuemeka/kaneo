import { sql } from "drizzle-orm";
import db from "../../database";

/** Keeps the newest 20 finished deliveries per automation. */
export async function pruneDeliveries(automationId: string) {
  await db.execute(sql`
    DELETE FROM automation_delivery
    WHERE automation_id = ${automationId} AND state <> 'pending'
      AND id NOT IN (
        SELECT id FROM automation_delivery
        WHERE automation_id = ${automationId} AND state <> 'pending'
        ORDER BY created_at DESC, id DESC LIMIT 20
      )
  `);
}
