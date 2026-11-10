import { z } from "../../../openapi";
import { SIMPLE_TRIGGER_EVENTS } from "./event-names";

export const simpleEventTriggerSchema = z.object({
  kind: z.literal("event"),
  event: z.enum(SIMPLE_TRIGGER_EVENTS),
});
