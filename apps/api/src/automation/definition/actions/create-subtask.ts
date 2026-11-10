import { z } from "../../../openapi";
import { templateSchema } from "../template-schema";

export const createSubtaskActionSchema = z.object({
  type: z.literal("create_subtask"),
  titleTemplate: templateSchema,
});
