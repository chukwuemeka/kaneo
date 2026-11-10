import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { clearDueDate } from "./clear-due-date";
import { executorContext } from "./test-context";

const { updateTaskDueDate } = vi.hoisted(() => ({
  updateTaskDueDate: vi.fn(),
}));
vi.mock("../../../task/controllers/update-task-due-date", () => ({
  default: updateTaskDueDate,
}));

describe("clearDueDate", () => {
  beforeEach(() => vi.clearAllMocks());

  it("clears a set due date", async () => {
    await clearDueDate.execute(
      { type: "clear_due_date" },
      executorContext({ task: { dueDate: new Date() } }),
    );
    expect(updateTaskDueDate).toHaveBeenCalledWith({
      id: "task-1",
      dueDate: null,
      currentUserId: "user-1",
    });
  });

  it("skips a task without a due date", async () => {
    const result = await clearDueDate.execute(
      { type: "clear_due_date" },
      executorContext(),
    );
    expect(result.status).toBe("skipped");
  });
});
