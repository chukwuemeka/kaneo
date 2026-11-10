import { z } from "../../../openapi";
import { idListSchema } from "../ids";

export const columnIsNotConditionSchema = z.object({
  type: z.literal("column_is_not"),
  columnIds: idListSchema,
});
