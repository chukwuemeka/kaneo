export type OffsetUnit = "m" | "h" | "d" | "w";
export type OffsetDirection = "before" | "after";

export type ParsedOffset = {
  direction: OffsetDirection;
  amount: number;
  unit: OffsetUnit;
};

const PATTERN = /^([+-])(\d{1,4})([mhdw])$/;

// "-2d" is two days before; "+1h" one hour after. Mirrors the API format.
export function parseOffset(offset: string): ParsedOffset | null {
  const match = PATTERN.exec(offset);
  if (!match) return null;
  return {
    direction: match[1] === "-" ? "before" : "after",
    amount: Number(match[2]),
    unit: match[3] as OffsetUnit,
  };
}

export function formatOffset({ direction, amount, unit }: ParsedOffset) {
  const whole = Math.max(0, Math.min(9999, Math.trunc(amount) || 0));
  return `${direction === "before" ? "-" : "+"}${whole}${unit}`;
}
