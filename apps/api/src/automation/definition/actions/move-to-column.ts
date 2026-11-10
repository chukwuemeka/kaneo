import { z } from "../../../openapi";
import { idSchema } from "../ids";

export const moveToColumnActionSchema = z.object({
  type: z.literal("move_to_column"),
  columnId: idSchema,
});
