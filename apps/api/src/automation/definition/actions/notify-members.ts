import { z } from "../../../openapi";
import { templateSchema } from "../template-schema";
import { recipientsSchema } from "./recipients";

export const notifyMembersActionSchema = z.object({
  type: z.literal("notify_members"),
  recipients: recipientsSchema,
  messageTemplate: templateSchema,
});
