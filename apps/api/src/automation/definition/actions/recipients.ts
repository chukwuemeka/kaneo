import { z } from "../../../openapi";
import { idSchema } from "../ids";

// Recipients are always workspace members; never free-form addresses.
// Kaneo has no watcher model, so there is no watchers option.
export const recipientsSchema = z
  .object({
    assignee: z.boolean().default(false).openapi({
      description: "Include the task's assignee.",
    }),
    originator: z.boolean().default(false).openapi({
      description:
        "Include the member who created the task. Skipped when the creator is unknown or no longer a workspace member.",
    }),
    mentioned: z.boolean().default(false).openapi({
      description:
        "Include the workspace members @mentioned in the triggering comment. Resolves to nobody for runs that a comment did not start.",
    }),
    userIds: z.array(idSchema).max(100).default([]),
  })
  .refine(
    (r) => r.assignee || r.originator || r.mentioned || r.userIds.length > 0,
    { message: "Choose at least one recipient." },
  );
