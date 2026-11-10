import { z } from "../../../openapi";
import { idSchema } from "../ids";
import { templateSchema } from "../template-schema";

export const postToChannelActionSchema = z.object({
  type: z.literal("post_to_channel"),
  integrationId: idSchema.openapi({
    description: "A chat integration configured on the rule's project.",
  }),
  messageTemplate: templateSchema,
});
