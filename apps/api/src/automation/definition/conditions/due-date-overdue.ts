import { z } from "../../../openapi";

export const dueDateOverdueConditionSchema = z.object({
  type: z.literal("due_date_overdue"),
});
