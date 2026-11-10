import { z } from "../../../openapi";
import { relativeOffsetSchema } from "../relative-offset";

export const setDueDateActionSchema = z.object({
  type: z.literal("set_due_date"),
  due: z.discriminatedUnion("mode", [
    z.object({ mode: z.literal("absolute"), date: z.iso.datetime() }),
    z.object({
      mode: z.literal("relative"),
      offset: relativeOffsetSchema,
      from: z.enum(["now", "due_date"]).default("now").openapi({
        description: "Base the offset on the run time or the current due date.",
      }),
    }),
  ]),
});
