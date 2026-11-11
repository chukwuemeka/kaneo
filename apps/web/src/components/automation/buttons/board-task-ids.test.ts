import { describe, expect, it } from "vite-plus/test";
import { boardTaskIds } from "./board-task-ids";

describe("boardTaskIds", () => {
  it("collects the visible tasks across columns", () => {
    expect(
      boardTaskIds({
        columns: [
          { tasks: [{ id: "a" }, { id: "b" }] },
          { tasks: [] },
          { tasks: [{ id: "c" }] },
        ],
      }),
    ).toEqual(["a", "b", "c"]);
  });

  it("is empty before the board loads", () => {
    expect(boardTaskIds(undefined)).toEqual([]);
  });
});
