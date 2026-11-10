import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { executorContext } from "./test-context";
import { setPriority } from "./set-priority";

const { updateTaskPriority } = vi.hoisted(() => ({
  updateTaskPriority: vi.fn(),
}));
vi.mock("../../../task/controllers/update-task-priority", () => ({
  default: updateTaskPriority,
}));

describe("setPriority", () => {
  beforeEach(() => vi.clearAllMocks());

  it("updates through the priority controller", async () => {
    await setPriority.execute(
      { type: "set_priority", priority: "urgent" },
      executorContext(),
    );
    expect(updateTaskPriority).toHaveBeenCalledWith({
      id: "task-1",
      priority: "urgent",
      currentUserId: "user-1",
    });
  });

  it("skips an unchanged priority", async () => {
    const result = await setPriority.execute(
      { type: "set_priority", priority: "low" },
      executorContext(),
    );
    expect(result.status).toBe("skipped");
  });
});
