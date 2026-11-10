import { z } from "../../../openapi";
import { prioritySchema } from "../priority";

export const setPriorityActionSchema = z.object({
  type: z.literal("set_priority"),
  priority: prioritySchema,
});
