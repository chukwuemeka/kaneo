import { and, asc, eq, lte, ne, sql } from "drizzle-orm";
import db from "../../database";
import {
  automationDeliveryTable,
  automationTable,
} from "../../database/schema";
import { MAX_DELIVERY_ATTEMPTS } from "./retry-policy";

// Email has its own lane so a slow SMTP server never holds up chat posts
// and webhooks.
export type DeliveryLane = "email" | "http";

/**
 * Leases the next due delivery for a minute, so API instances never send the
 * same job twice. Deleting an automation cascades its queue away; disabling
 * one fails what it had queued.
 */
export async function claimDelivery(lane: DeliveryLane) {
  const delivery = automationDeliveryTable;
  return db.transaction(async (tx) => {
    const [job] = await tx
      .select({
        delivery,
        projectId: automationTable.projectId,
        enabled: automationTable.enabled,
      })
      .from(delivery)
      .innerJoin(automationTable, eq(delivery.automationId, automationTable.id))
      .where(
        and(
          eq(delivery.state, "pending"),
          lane === "email"
            ? eq(delivery.kind, "email")
            : ne(delivery.kind, "email"),
          lte(
            delivery.nextAttemptAt,
            sql`(clock_timestamp() AT TIME ZONE 'utc')`,
          ),
        ),
      )
      .orderBy(asc(delivery.nextAttemptAt), asc(delivery.id))
      .limit(1)
      .for("update", { of: delivery, skipLocked: true });
    if (!job) return null;
    const errorCode = !job.enabled
      ? "disabled"
      : job.delivery.attempts >= MAX_DELIVERY_ATTEMPTS
        ? "interrupted"
        : null;
    if (errorCode) {
      await tx
        .update(delivery)
        .set({ state: "failed", errorCode })
        .where(eq(delivery.id, job.delivery.id));
      return { skipped: true as const };
    }
    const attempts = job.delivery.attempts + 1;
    await tx
      .update(delivery)
      .set({
        attempts,
        nextAttemptAt: sql`(clock_timestamp() AT TIME ZONE 'utc') + interval '1 minute'`,
      })
      .where(eq(delivery.id, job.delivery.id));
    return {
      skipped: false as const,
      projectId: job.projectId,
      delivery: { ...job.delivery, attempts },
    };
  });
}
