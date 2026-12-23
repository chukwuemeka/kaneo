export type Placement = "top" | "bottom";

export type PlacementPlan =
  | { kind: "unchanged" }
  | { kind: "set"; position: number }
  // Position 0 is the lowest allowed, so the other tasks make room.
  | { kind: "shift-others"; position: 0 };

/**
 * Plans where a task goes in its column. `others` holds the positions of the
 * column's other tasks (null for tasks that were never positioned).
 */
export function planPlacement(
  current: number | null,
  others: ReadonlyArray<number | null>,
  placement: Placement,
): PlacementPlan {
  const positions = others.filter((p): p is number => p !== null);
  if (positions.length === 0) return { kind: "unchanged" };
  if (placement === "top") {
    const lowest = Math.min(...positions);
    if (current !== null && current < lowest) return { kind: "unchanged" };
    return lowest > 0
      ? { kind: "set", position: lowest - 1 }
      : { kind: "shift-others", position: 0 };
  }
  const highest = Math.max(...positions);
  if (current !== null && current > highest) return { kind: "unchanged" };
  return { kind: "set", position: highest + 1 };
}
