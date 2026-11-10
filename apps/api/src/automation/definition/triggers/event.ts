import { z } from "../../../openapi";
import { integrationEventTriggerSchema } from "./event-integration";
import { simpleEventTriggerSchema } from "./event-simple";
import { taskMovedTriggerSchema } from "./event-task-moved";

export const eventTriggerSchema = z.union([
  taskMovedTriggerSchema,
  integrationEventTriggerSchema,
  simpleEventTriggerSchema,
]);

export type EventTrigger = z.infer<typeof eventTriggerSchema>;
