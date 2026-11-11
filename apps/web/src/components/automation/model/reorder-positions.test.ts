import { describe, expect, it } from "vite-plus/test";
import { reorderPositions } from "./reorder-positions";

describe("reorderPositions", () => {
  it("reuses the tab's positions in the new order", () => {
    const items = [
      { id: "a", position: 2 },
      { id: "b", position: 5 },
      { id: "c", position: 9 },
    ];
    expect(reorderPositions(items, 2, 0)).toEqual([
      { id: "c", position: 2 },
      { id: "a", position: 5 },
      { id: "b", position: 9 },
    ]);
  });

  it("returns null when nothing moves", () => {
    expect(reorderPositions([{ id: "a", position: 0 }], 0, 1)).toBeNull();
  });
});
