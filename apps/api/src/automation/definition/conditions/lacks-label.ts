import { z } from "../../../openapi";
import { idSchema } from "../ids";

export const lacksLabelConditionSchema = z.object({
  type: z.literal("lacks_label"),
  labelId: idSchema,
});
