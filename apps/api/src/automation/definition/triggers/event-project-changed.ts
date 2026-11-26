import { z } from "../../../openapi";
import { idSchema } from "../ids";

export const projectChangedTriggerSchema = z.object({
  kind: z.literal("event"),
  event: z.literal("task.project_changed"),
  direction: z.enum(["arrived", "left"]).openapi({
    description:
      "arrived: a task moved into this project. left: a task moved out of this project.",
  }),
  otherProjectId: idSchema.optional().openapi({
    description:
      "Only fire when the task came from (arrived) or went to (left) this project.",
  }),
});
