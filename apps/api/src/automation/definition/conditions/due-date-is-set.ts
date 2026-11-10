import { z } from "../../../openapi";

export const dueDateIsSetConditionSchema = z.object({
  type: z.literal("due_date_is_set"),
});
