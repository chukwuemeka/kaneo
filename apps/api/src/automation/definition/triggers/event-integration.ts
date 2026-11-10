import { z } from "../../../openapi";

// The events workflow_rule handles today, e.g. integration "github" and
// eventType "pull_request_merged".
export const integrationEventTriggerSchema = z.object({
  kind: z.literal("event"),
  event: z.literal("integration"),
  integrationType: z.string().min(1).max(64),
  eventType: z.string().min(1).max(128),
});
