import { validateWebhookUrl } from "../../admin/webhooks/validate-webhook-url";
import { decryptSecret } from "../../notification-preferences/secrets";
import { sendOutboundRequest } from "../../utils/outbound-request";
import { DeliveryError } from "./delivery-error";
import type { WebhookDeliveryPayload } from "./payloads";
import { signPayload } from "./sign-payload";
import { loadAutomationWebhookSecret } from "./webhook-secret";

export const WEBHOOK_TIMEOUT_MS = 5_000;

/**
 * Re-validates the URL (DNS may have changed since save), signs the body
 * with the automation's secret and posts it with a timeout. The socket-level
 * check in `sendOutboundRequest` also blocks DNS rebinding.
 */
export async function deliverWebhook(
  payload: WebhookDeliveryPayload,
  automationId: string,
  deliveryId: string,
): Promise<number> {
  try {
    await validateWebhookUrl(payload.url);
  } catch {
    throw new DeliveryError("destination");
  }
  let secret: string | null | undefined;
  try {
    secret = decryptSecret(await loadAutomationWebhookSecret(automationId));
  } catch {
    secret = null;
  }
  if (!secret) throw new DeliveryError("signing");
  const body = JSON.stringify(payload.body);
  const timestamp = Math.floor(Date.now() / 1000).toString();
  return (await sendOutboundRequest(
    payload.url,
    {
      body,
      headers: {
        "content-type": "application/json",
        "x-kaneo-timestamp": timestamp,
        "x-kaneo-signature": signPayload(secret, timestamp, body),
        "x-kaneo-delivery": deliveryId,
      },
    },
    {
      publicDestination: true,
      readStatus: true,
      timeoutMs: WEBHOOK_TIMEOUT_MS,
    },
  )) as number;
}
