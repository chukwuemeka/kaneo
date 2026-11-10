import { z } from "../../../openapi";
import { idListSchema } from "../ids";

export const assigneeIsConditionSchema = z.object({
  type: z.literal("assignee_is"),
  userIds: idListSchema,
});
