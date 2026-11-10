import { z } from "../../../openapi";
import { idSchema } from "../ids";

export const taskMovedTriggerSchema = z.object({
  kind: z.literal("event"),
  event: z.literal("task.moved"),
  fromColumnId: idSchema.optional().openapi({
    description: "Only fire when the task leaves this column.",
  }),
  toColumnId: idSchema.optional().openapi({
    description: "Only fire when the task enters this column.",
  }),
});
