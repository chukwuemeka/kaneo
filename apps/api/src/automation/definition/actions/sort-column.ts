import { z } from "../../../openapi";
import { idSchema } from "../ids";

export const sortByField = z.enum([
  "due_date",
  "priority",
  "created_at",
  "custom_field",
  "title",
]);
export const sortDirectionField = z.enum(["asc", "desc"]);

export const sortColumnActionSchema = z
  .object({
    type: z.literal("sort_column"),
    columnId: idSchema.optional().openapi({
      description: "Column to sort. Omit to sort every column.",
    }),
    by: sortByField,
    direction: sortDirectionField.default("asc"),
    fieldId: idSchema.optional().openapi({
      description:
        "Number custom field, required when sorting by custom_field.",
    }),
  })
  .refine((a) => a.by !== "custom_field" || a.fieldId, {
    message: "fieldId is required when sorting by custom_field.",
    path: ["fieldId"],
  });
