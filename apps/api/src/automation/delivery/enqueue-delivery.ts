import db from "../../database";
import { automationDeliveryTable } from "../../database/schema";
import type { DeliveryPayload } from "./payloads";

/** Queues outbound work; the delivery worker sends it outside the run. */
export async function enqueueDelivery(
  automationId: string,
  delivery: DeliveryPayload,
) {
  await db.insert(automationDeliveryTable).values({
    automationId,
    kind: delivery.kind,
    payload: delivery.payload,
  });
}
