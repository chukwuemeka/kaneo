import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { executorContext } from "./test-context";
import { setAssignee } from "./set-assignee";

const { updateTaskAssignee } = vi.hoisted(() => ({
  updateTaskAssignee: vi.fn(),
}));
vi.mock("../../../task/controllers/update-task-assignee", () => ({
  default: updateTaskAssignee,
}));

const toActor = { type: "set_assignee", assignee: { kind: "actor" } } as const;

describe("setAssignee", () => {
  beforeEach(() => vi.clearAllMocks());

  it("assigns the member who pressed the button", async () => {
    await setAssignee.execute(
      toActor,
      executorContext({ runnerUserId: "clicker-1" }),
    );
    expect(updateTaskAssignee).toHaveBeenCalledWith({
      id: "task-1",
      userId: "clicker-1",
      currentUserId: "user-1",
    });
  });

  it("rejects the runner target outside manual automations", async () => {
    const context = executorContext({ runnerUserId: null });
    context.automation.kind = "event";
    await expect(setAssignee.execute(toActor, context)).rejects.toThrow(
      /card and board buttons/,
    );
    expect(updateTaskAssignee).not.toHaveBeenCalled();
  });

  it("assigns a named member and skips when already assigned", async () => {
    const toUser = {
      type: "set_assignee",
      assignee: { kind: "user", userId: "user-2" },
    } as const;
    await setAssignee.execute(toUser, executorContext());
    expect(updateTaskAssignee).toHaveBeenCalledTimes(1);

    const result = await setAssignee.execute(
      toUser,
      executorContext({ task: { userId: "user-2" } }),
    );
    expect(result.status).toBe("skipped");
    expect(updateTaskAssignee).toHaveBeenCalledTimes(1);
  });

  it("needs task:assign", () => {
    expect(setAssignee.permissions(toActor)).toEqual({ task: ["assign"] });
  });
});
