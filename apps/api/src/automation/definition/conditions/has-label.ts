import { z } from "../../../openapi";
import { idSchema } from "../ids";

export const hasLabelConditionSchema = z.object({
  type: z.literal("has_label"),
  labelId: idSchema,
});
