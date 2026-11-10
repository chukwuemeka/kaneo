import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { executorContext } from "./test-context";
import { unassign } from "./unassign";

const { updateTaskAssignee } = vi.hoisted(() => ({
  updateTaskAssignee: vi.fn(),
}));
vi.mock("../../../task/controllers/update-task-assignee", () => ({
  default: updateTaskAssignee,
}));

describe("unassign", () => {
  beforeEach(() => vi.clearAllMocks());

  it("clears the assignee", async () => {
    await unassign.execute(
      { type: "unassign" },
      executorContext({ task: { userId: "user-2" } }),
    );
    expect(updateTaskAssignee).toHaveBeenCalledWith({
      id: "task-1",
      userId: null,
      currentUserId: "user-1",
    });
  });

  it("skips an unassigned task", async () => {
    const result = await unassign.execute(
      { type: "unassign" },
      executorContext(),
    );
    expect(result.status).toBe("skipped");
    expect(updateTaskAssignee).not.toHaveBeenCalled();
  });
});
