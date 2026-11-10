import { z } from "../../../openapi";
import { idSchema } from "../ids";

export const setCustomFieldActionSchema = z.object({
  type: z.literal("set_custom_field"),
  fieldId: idSchema,
  value: z.string().max(5000).nullable().openapi({
    description: "New value; null clears the field.",
  }),
});
