import { z } from "../../../openapi";
import { prioritySchema } from "../priority";

export const priorityIsConditionSchema = z.object({
  type: z.literal("priority_is"),
  priorities: z.array(prioritySchema).min(1),
});
