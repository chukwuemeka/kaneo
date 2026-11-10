import { z } from "../../../openapi";
import { templateSchema } from "../template-schema";
import { recipientsSchema } from "./recipients";

export const sendEmailActionSchema = z.object({
  type: z.literal("send_email"),
  recipients: recipientsSchema,
  subjectTemplate: templateSchema,
  bodyTemplate: templateSchema,
});
