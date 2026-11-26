import { HTTPException } from "hono/http-exception";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { moveToProject } from "./move-to-project";
import { executorContext } from "./test-context";

const { findFirst, moveTask } = vi.hoisted(() => ({
  findFirst: vi.fn(),
  moveTask: vi.fn(),
}));
vi.mock("../../../database", () => ({
  default: { query: { columnTable: { findFirst } } },
}));
vi.mock("../../../task/controllers/move-task", () => ({ default: moveTask }));

const action = {
  type: "move_to_project",
  targetProjectId: "project-2",
  targetColumnId: "column-2",
} as const;
const noColumn = {
  type: "move_to_project",
  targetProjectId: "project-2",
} as const;

describe("moveToProject", () => {
  beforeEach(() => vi.clearAllMocks());

  it("skips a task already in the target project", async () => {
    const result = await moveToProject.execute(
      action,
      executorContext({ task: { projectId: "project-2" } }),
    );
    expect(result).toEqual({
      status: "skipped",
      reason: "Already in that project",
    });
    expect(moveTask).not.toHaveBeenCalled();
  });

  it("fails when the column is not in the target project", async () => {
    findFirst.mockResolvedValue(undefined);
    await expect(
      moveToProject.execute(action, executorContext()),
    ).rejects.toThrow("Column not found");
    expect(moveTask).not.toHaveBeenCalled();
  });

  it("moves with the chosen column's slug", async () => {
    findFirst.mockResolvedValue({ slug: "done" });
    await expect(
      moveToProject.execute(action, executorContext()),
    ).resolves.toEqual({ status: "succeeded" });
    expect(moveTask).toHaveBeenCalledWith({
      taskId: "task-1",
      destinationProjectId: "project-2",
      destinationStatus: "done",
      currentUserId: "user-1",
    });
  });

  it("leaves the status undefined without a column", async () => {
    await moveToProject.execute(noColumn, executorContext());
    expect(findFirst).not.toHaveBeenCalled();
    expect(moveTask).toHaveBeenCalledWith({
      taskId: "task-1",
      destinationProjectId: "project-2",
      destinationStatus: undefined,
      currentUserId: "user-1",
    });
  });

  it.each([
    [403, "You don't have access to this project"],
    [404, "Project not found"],
  ])("hides a %i as Project not found", async (status, message) => {
    moveTask.mockRejectedValue(new HTTPException(status as 403, { message }));
    await expect(
      moveToProject.execute(noColumn, executorContext()),
    ).rejects.toMatchObject({ message: "Project not found" });
  });

  it("keeps the message of a 409", async () => {
    moveTask.mockRejectedValue(
      new HTTPException(409, { message: "Task was moved concurrently" }),
    );
    await expect(
      moveToProject.execute(noColumn, executorContext()),
    ).rejects.toMatchObject({ message: "Task was moved concurrently" });
  });

  it("rethrows other errors unchanged", async () => {
    const other = new HTTPException(400, { message: "No workflow" });
    moveTask.mockRejectedValue(other);
    await expect(
      moveToProject.execute(noColumn, executorContext()),
    ).rejects.toBe(other);
  });

  it("needs task:update", () => {
    expect(moveToProject.permissions(action)).toEqual({ task: ["update"] });
  });
});
