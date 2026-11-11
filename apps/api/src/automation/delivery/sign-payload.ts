import { createHmac } from "node:crypto";

/**
 * Signs `<timestamp>.<body>` with HMAC-SHA256, the same scheme as instance
 * webhooks, so receivers can verify both with one routine.
 */
export function signPayload(secret: string, timestamp: string, body: string) {
  return `sha256=${createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex")}`;
}
