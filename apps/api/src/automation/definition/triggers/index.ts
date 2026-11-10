import { z } from "../../../openapi";
import { dueRelativeTriggerSchema } from "./due-relative";
import { eventTriggerSchema } from "./event";
import { manualBoardTriggerSchema } from "./manual-board";
import { manualCardTriggerSchema } from "./manual-card";

export const AUTOMATION_KINDS = [
  "event",
  "manual_card",
  "manual_board",
  "due_relative",
] as const;

export type AutomationKind = (typeof AUTOMATION_KINDS)[number];

export const triggerSchema = z.union([
  eventTriggerSchema,
  manualCardTriggerSchema,
  manualBoardTriggerSchema,
  dueRelativeTriggerSchema,
]);

export type AutomationTrigger = z.infer<typeof triggerSchema>;
