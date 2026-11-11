import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { countBoardMatches } from "./count-board-matches";

const mocks = vi.hoisted(() => ({
  load: vi.fn(),
  resolveBoardTasks: vi.fn(),
  matching: vi.fn(),
}));

vi.mock("./load-runnable-button", () => ({ loadRunnableButton: mocks.load }));
vi.mock("./resolve-run-tasks", () => ({
  resolveBoardTasks: mocks.resolveBoardTasks,
}));
vi.mock("./matching-task-ids", () => ({ matchingTaskIds: mocks.matching }));

const input = {
  automationId: "auto-1",
  workspaceId: "ws-1",
  userId: "user-1",
  target: { taskIds: ["t1", "t2", "t3"] },
};

describe("countBoardMatches", () => {
  beforeEach(() => vi.clearAllMocks());

  it("counts the resolved tasks and those whose conditions match", async () => {
    mocks.load.mockResolvedValue({ kind: "manual_board", projectId: "p1" });
    mocks.resolveBoardTasks.mockResolvedValue(["t1", "t2", "t3"]);
    mocks.matching.mockResolvedValue(["t2"]);

    await expect(countBoardMatches(input)).resolves.toEqual({
      taskCount: 3,
      matchingCount: 1,
    });
    expect(mocks.resolveBoardTasks).toHaveBeenCalledWith(
      "p1",
      "ws-1",
      input.target,
    );
  });

  it("rejects card buttons", async () => {
    mocks.load.mockResolvedValue({ kind: "manual_card", projectId: "p1" });
    await expect(countBoardMatches(input)).rejects.toMatchObject({
      status: 400,
    });
    expect(mocks.resolveBoardTasks).not.toHaveBeenCalled();
  });

  it("passes on the loader's permission refusal", async () => {
    mocks.load.mockRejectedValue(
      Object.assign(new Error("no"), { status: 403 }),
    );
    await expect(countBoardMatches(input)).rejects.toMatchObject({
      status: 403,
    });
  });
});
