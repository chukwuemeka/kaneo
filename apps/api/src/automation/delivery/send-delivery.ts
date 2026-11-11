import { and, eq, sql } from "drizzle-orm";
import db from "../../database";
import { automationDeliveryTable } from "../../database/schema";
import { claimDelivery, type DeliveryLane } from "./claim-delivery";
import { deliverChannel } from "./deliver-channel";
import { deliverEmail } from "./deliver-email";
import { deliverWebhook } from "./deliver-webhook";
import { toDeliveryError } from "./delivery-error";
import type {
  ChannelDeliveryPayload,
  EmailDeliveryPayload,
  WebhookDeliveryPayload,
} from "./payloads";
import { pruneDeliveries } from "./prune-deliveries";
import { deliveryOutcome, retryDelaySeconds } from "./retry-policy";

type Claimed = Extract<
  NonNullable<Awaited<ReturnType<typeof claimDelivery>>>,
  { skipped: false }
>;

async function attempt({ delivery, projectId }: Claimed) {
  switch (delivery.kind) {
    case "email":
      await deliverEmail(delivery.payload as EmailDeliveryPayload);
      return null;
    case "channel":
      await deliverChannel(
        delivery.payload as ChannelDeliveryPayload,
        projectId,
      );
      return null;
    case "webhook":
      return deliverWebhook(
        delivery.payload as WebhookDeliveryPayload,
        delivery.automationId,
        delivery.id,
      );
  }
}

/** Sends one due delivery. Returns false when nothing is due. */
export async function sendDelivery(lane: DeliveryLane) {
  const job = await claimDelivery(lane);
  if (!job) return false;
  if (job.skipped) return true;
  const { delivery } = job;
  let statusCode: number | null = null;
  let error: { code: string; statusCode: number | null } | null = null;
  try {
    statusCode = await attempt(job);
  } catch (caught) {
    // Only a code is kept: a response body or error message may carry a
    // credential-bearing URL or token.
    const failure = toDeliveryError(caught);
    error = { code: failure.code, statusCode: failure.statusCode };
  }
  const outcome = deliveryOutcome(delivery.attempts, error);
  await db
    .update(automationDeliveryTable)
    .set({
      state: outcome.state,
      errorCode: outcome.errorCode,
      statusCode: outcome.statusCode ?? statusCode,
      nextAttemptAt: sql`(clock_timestamp() AT TIME ZONE 'utc') + ${retryDelaySeconds(delivery.attempts)} * interval '1 second'`,
    })
    .where(
      and(
        eq(automationDeliveryTable.id, delivery.id),
        eq(automationDeliveryTable.state, "pending"),
        eq(automationDeliveryTable.attempts, delivery.attempts),
      ),
    );
  await pruneDeliveries(delivery.automationId);
  return true;
}
