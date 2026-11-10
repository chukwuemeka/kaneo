import { z } from "../../../openapi";
import { idSchema } from "../ids";

// Recipients are always workspace members; never free-form addresses.
export const recipientsSchema = z
  .object({
    assignee: z.boolean().default(false),
    watchers: z.boolean().default(false),
    userIds: z.array(idSchema).max(100).default([]),
  })
  .refine((r) => r.assignee || r.watchers || r.userIds.length > 0, {
    message: "Choose at least one recipient.",
  });
