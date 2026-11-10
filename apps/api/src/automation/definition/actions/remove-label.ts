import { z } from "../../../openapi";
import { idSchema } from "../ids";

export const removeLabelActionSchema = z.object({
  type: z.literal("remove_label"),
  labelId: idSchema,
});
