import { describe, expect, it, vi } from "vite-plus/test";
import {
  BOARD_RUN_TOO_MANY_TASKS,
  resolveBoardTasks,
} from "./resolve-run-tasks";

vi.mock("../../database", () => ({ default: {} }));

describe("resolveBoardTasks", () => {
  it("rejects more than 500 task ids with a machine-readable code", async () => {
    const taskIds = Array.from({ length: 501 }, (_, i) => `t${i}`);
    await expect(
      resolveBoardTasks("p1", "ws-1", { taskIds }),
    ).rejects.toMatchObject({ status: 400, code: BOARD_RUN_TOO_MANY_TASKS });
  });
});
