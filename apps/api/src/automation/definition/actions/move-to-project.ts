import { z } from "../../../openapi";
import { idSchema } from "../ids";

export const moveToProjectActionSchema = z.object({
  type: z.literal("move_to_project"),
  targetProjectId: idSchema.openapi({
    description: "Project in the same workspace to move the task to.",
  }),
  targetColumnId: idSchema.optional().openapi({
    description:
      "Column in the target project. Omitted: the column with the same name, else the first column.",
  }),
});
