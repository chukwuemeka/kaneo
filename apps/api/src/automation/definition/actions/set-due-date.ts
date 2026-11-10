import { z } from "../../../openapi";
import { relativeOffsetSchema } from "../relative-offset";

// Due dates are whole days, so only day and week offsets make sense.
const dueOffsetSchema = relativeOffsetSchema
  .refine((offset) => /[dw]$/.test(offset), {
    message: "Use a day (d) or week (w) offset for due dates.",
  })
  .openapi({ description: 'Signed whole-day offset such as "+3d" or "-1w".' });

export const setDueDateActionSchema = z.object({
  type: z.literal("set_due_date"),
  due: z.discriminatedUnion("mode", [
    z.object({ mode: z.literal("absolute"), date: z.iso.datetime() }),
    z.object({
      mode: z.literal("relative"),
      offset: dueOffsetSchema,
      from: z.enum(["now", "due_date"]).default("now").openapi({
        description: "Base the offset on the run time or the current due date.",
      }),
    }),
  ]),
});
