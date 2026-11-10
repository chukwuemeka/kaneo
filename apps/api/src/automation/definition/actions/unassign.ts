import { z } from "../../../openapi";

export const unassignActionSchema = z.object({
  type: z.literal("unassign"),
});
