import { z } from "../../../openapi";
import { idSchema } from "../ids";

// Recipients are always workspace members; never free-form addresses.
// Kaneo has no watcher model, so there is no watchers option.
export const recipientsSchema = z
  .object({
    assignee: z.boolean().default(false),
    userIds: z.array(idSchema).max(100).default([]),
  })
  .refine((r) => r.assignee || r.userIds.length > 0, {
    message: "Choose at least one recipient.",
  });
