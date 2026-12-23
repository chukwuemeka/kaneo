import { z } from "../../../openapi";
import { idSchema } from "../ids";

// At least one of users, actor or originator is required; the definition
// check rejects an empty rule (a refinement here would break the action union).
export const addMembersActionSchema = z.object({
  type: z.literal("add_members"),
  users: z.array(idSchema).max(50).default([]).openapi({
    description: "Workspace members to add to the card.",
  }),
  actor: z.boolean().optional().openapi({
    description:
      "Also add whoever caused the run: the member who clicked a button, or whose change triggered an event rule. Not available for due-date rules.",
  }),
  originator: z.boolean().optional().openapi({
    description: "Also add the member who created the task, when known.",
  }),
});
