import { z } from "../../../openapi";
import { idSchema } from "../ids";

// `actor` is whoever caused the run: the member who clicked a card or board
// button, or the member whose change triggered an event rule (the step is
// skipped when an event has no user, e.g. an integration event). Due-date
// rules have no actor, so automation-definition.ts rejects it there.
export const assigneeTargetSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("actor") }),
  z.object({ kind: z.literal("user"), userId: idSchema }),
]);

export const setAssigneeActionSchema = z.object({
  type: z.literal("set_assignee"),
  assignee: assigneeTargetSchema,
});
