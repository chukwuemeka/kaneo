import { z } from "../../../openapi";

export const placeInColumnActionSchema = z.object({
  type: z.literal("place_in_column"),
  placement: z.enum(["top", "bottom"]).openapi({
    description:
      "Where to put the task within its current column. Place it after a move_to_column action in the same rule to use the new column.",
  }),
});
