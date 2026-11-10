import { z } from "../../../openapi";
import { idSchema } from "../ids";

export const addLabelActionSchema = z.object({
  type: z.literal("add_label"),
  labelId: idSchema,
});
