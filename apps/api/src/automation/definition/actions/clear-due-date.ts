import { z } from "../../../openapi";

export const clearDueDateActionSchema = z.object({
  type: z.literal("clear_due_date"),
});
