import {
  sortByField,
  sortDirectionField,
} from "../automation/definition/actions/sort-column";
import { idSchema } from "../automation/definition/ids";
import { z } from "../openapi";

export const projectIdParam = z.object({ projectId: z.string() });

export const columnParam = z.object({ id: z.string() });

export const createColumnBody = z.object({
  name: z.string(),
  icon: z.string().optional(),
  color: z.string().optional(),
  isFinal: z.boolean().optional(),
});

export const updateColumnBody = z.object({
  name: z.string().optional(),
  icon: z.string().nullable().optional(),
  color: z.string().nullable().optional(),
  isFinal: z.boolean().optional(),
});

export const reorderColumnsBody = z.object({
  columns: z.array(z.object({ id: z.string(), position: z.number() })).openapi({
    description:
      "Every column keeps its new position. Columns from another project are rejected.",
  }),
});

export const sortColumnBody = z
  .object({
    by: sortByField,
    direction: sortDirectionField.default("asc"),
    fieldId: idSchema.optional().openapi({
      description:
        "Number custom field of the column's project, required when sorting by custom_field.",
    }),
  })
  .refine((body) => body.by !== "custom_field" || body.fieldId, {
    message: "fieldId is required when sorting by custom_field.",
    path: ["fieldId"],
  });
