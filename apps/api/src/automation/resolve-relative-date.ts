import { RELATIVE_OFFSET_PATTERN } from "./definition/relative-offset";

const UNIT_MS = {
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
  w: 604_800_000,
} as const;

/** Applies an offset such as "+3d" or "-2h" to `base`. */
export function resolveRelativeDate(offset: string, base: Date): Date {
  const match = RELATIVE_OFFSET_PATTERN.exec(offset);
  if (!match) {
    throw new Error(`Invalid relative offset: ${offset}`);
  }

  const [, sign, amount, unit] = match;
  const delta = Number(amount) * UNIT_MS[unit as keyof typeof UNIT_MS];

  return new Date(base.getTime() + (sign === "-" ? -delta : delta));
}
