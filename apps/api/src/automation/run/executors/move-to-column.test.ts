import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { executorContext } from "./test-context";
import { moveToColumn } from "./move-to-column";

const { findFirst, updateTaskStatus } = vi.hoisted(() => ({
  findFirst: vi.fn(),
  updateTaskStatus: vi.fn(),
}));
vi.mock("../../../database", () => ({
  default: { query: { columnTable: { findFirst } } },
}));
vi.mock("../../../task/controllers/update-task-status", () => ({
  default: updateTaskStatus,
}));

const action = { type: "move_to_column", columnId: "column-done" } as const;

describe("moveToColumn", () => {
  beforeEach(() => vi.clearAllMocks());

  it("moves through the status controller using the column slug", async () => {
    findFirst.mockResolvedValue({ slug: "done" });
    await expect(
      moveToColumn.execute(action, executorContext()),
    ).resolves.toEqual({ status: "succeeded" });
    expect(updateTaskStatus).toHaveBeenCalledWith({
      id: "task-1",
      status: "done",
      currentUserId: "user-1",
    });
  });

  it("skips a task already in the column", async () => {
    findFirst.mockResolvedValue({ slug: "done" });
    const result = await moveToColumn.execute(
      action,
      executorContext({ task: { columnId: "column-done" } }),
    );
    expect(result.status).toBe("skipped");
    expect(updateTaskStatus).not.toHaveBeenCalled();
  });

  it("fails when the column is not in the task project", async () => {
    findFirst.mockResolvedValue(undefined);
    await expect(
      moveToColumn.execute(action, executorContext()),
    ).rejects.toThrow("Column not found");
  });

  it("needs task:update", () => {
    expect(moveToColumn.permissions(action)).toEqual({ task: ["update"] });
  });
});
