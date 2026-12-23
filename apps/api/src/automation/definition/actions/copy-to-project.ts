import { z } from "../../../openapi";
import { idSchema } from "../ids";

export const copyToProjectActionSchema = z.object({
  type: z.literal("copy_to_project"),
  projectId: idSchema.openapi({
    description:
      "Project in the same workspace to copy the task into. Another project than the rule's own.",
  }),
  columnId: idSchema.optional().openapi({
    description: "Column in that project. Omitted: the project's first column.",
  }),
});
