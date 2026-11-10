import { z } from "../../../openapi";
import { idSchema } from "../ids";

export const customFieldEqualsConditionSchema = z.object({
  type: z.literal("custom_field_equals"),
  fieldId: idSchema,
  value: z.string().max(5000),
});
