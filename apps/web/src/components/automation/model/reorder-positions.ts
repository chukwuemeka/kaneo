import { moveItem } from "./move-item";

type Positioned = { id: string; position: number };

// Moves one automation within its tab and hands the tab's existing position
// values out again in the new order, so other tabs keep their positions.
export function reorderPositions(
  items: Positioned[],
  from: number,
  to: number,
): Positioned[] | null {
  const moved = moveItem(items, from, to);
  if (moved === items) return null;
  const positions = items.map((item) => item.position).sort((a, b) => a - b);
  return moved.map((item, index) => ({
    id: item.id,
    position: positions[index] ?? index,
  }));
}
