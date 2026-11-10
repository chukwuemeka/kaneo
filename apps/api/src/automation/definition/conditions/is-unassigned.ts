import { z } from "../../../openapi";

export const isUnassignedConditionSchema = z.object({
  type: z.literal("is_unassigned"),
});
