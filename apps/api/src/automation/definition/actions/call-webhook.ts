import { z } from "../../../openapi";

// The URL is SSRF-validated on save and again on delivery (WS-6).
export const callWebhookActionSchema = z.object({
  type: z.literal("call_webhook"),
  url: z.url({ protocol: /^https?$/ }).max(2048),
});
