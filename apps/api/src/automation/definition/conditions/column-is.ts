import { z } from "../../../openapi";
import { idListSchema } from "../ids";

export const columnIsConditionSchema = z.object({
  type: z.literal("column_is"),
  columnIds: idListSchema,
});
