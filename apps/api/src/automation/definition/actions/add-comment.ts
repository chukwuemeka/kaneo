import { z } from "../../../openapi";
import { templateSchema } from "../template-schema";

export const addCommentActionSchema = z.object({
  type: z.literal("add_comment"),
  template: templateSchema,
});
