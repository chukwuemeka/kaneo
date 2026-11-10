import { z } from "../../../openapi";
import { idListSchema } from "../ids";

export const triggeredByUserConditionSchema = z.object({
  type: z.literal("triggered_by_user"),
  userIds: idListSchema,
});
