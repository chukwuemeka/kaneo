import { z } from "../../../openapi";
import { idSchema } from "../ids";
import { templateSchema } from "../template-schema";

export const createLinkedTaskActionSchema = z.object({
  type: z.literal("create_linked_task"),
  titleTemplate: templateSchema,
  relationType: z.enum(["blocks", "related"]),
  targetProjectId: idSchema.optional().openapi({
    description:
      "Project to create the task in. Defaults to the rule's project.",
  }),
});
