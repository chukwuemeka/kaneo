import { z } from "../../../openapi";
import { idSchema } from "../ids";

export const customFieldIsEmptyConditionSchema = z.object({
  type: z.literal("custom_field_is_empty"),
  fieldId: idSchema,
});
