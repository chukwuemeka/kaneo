import { z } from "../../openapi";

// "+3d", "-2h", "+30m", "+1w": a signed amount and a unit.
export const RELATIVE_OFFSET_PATTERN = /^([+-])(\d{1,4})([mhdw])$/;

export const relativeOffsetSchema = z
  .string()
  .regex(RELATIVE_OFFSET_PATTERN)
  .openapi({
    description:
      'Signed offset such as "+3d" or "-2h". Units: m (minutes), h (hours), d (days), w (weeks).',
  });

export type RelativeOffset = z.infer<typeof relativeOffsetSchema>;
