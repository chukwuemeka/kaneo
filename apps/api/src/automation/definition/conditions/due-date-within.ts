import { z } from "../../../openapi";

export const dueDateWithinConditionSchema = z.object({
  type: z.literal("due_date_within"),
  days: z.number().int().min(0).max(365).openapi({
    description: "Due between now and this many days from now.",
  }),
});
