import { z } from "../../../openapi";

export const logTimeActionSchema = z.object({
  type: z.literal("log_time"),
  durationMinutes: z
    .number()
    .int()
    .min(1)
    .max(24 * 60),
  description: z.string().max(1000).optional(),
});
