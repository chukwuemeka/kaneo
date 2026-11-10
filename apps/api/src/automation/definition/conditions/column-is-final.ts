import { z } from "../../../openapi";

export const columnIsFinalConditionSchema = z.object({
  type: z.literal("column_is_final"),
  value: z.boolean().default(true).openapi({
    description: "false matches tasks in a column that is not final.",
  }),
});
