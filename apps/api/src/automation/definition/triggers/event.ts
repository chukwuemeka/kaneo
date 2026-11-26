import { z } from "../../../openapi";
import { integrationEventTriggerSchema } from "./event-integration";
import { simpleEventTriggerSchema } from "./event-simple";
import { projectChangedTriggerSchema } from "./event-project-changed";
import { taskMovedTriggerSchema } from "./event-task-moved";

export const eventTriggerSchema = z.union([
  taskMovedTriggerSchema,
  projectChangedTriggerSchema,
  integrationEventTriggerSchema,
  simpleEventTriggerSchema,
]);

export type EventTrigger = z.infer<typeof eventTriggerSchema>;
