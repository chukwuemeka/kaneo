import { z } from "../../../openapi";
import { relativeOffsetSchema } from "../relative-offset";

export const dueRelativeTriggerSchema = z.object({
  kind: z.literal("due_relative"),
  offset: relativeOffsetSchema.openapi({
    description:
      'When to fire relative to the due date: "-2d" is two days before, "+1h" one hour after.',
  }),
});
