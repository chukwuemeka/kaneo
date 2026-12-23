import { HTTPException } from "hono/http-exception";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { copyToProject } from "./copy-to-project";
import { executorContext } from "./test-context";

const { duplicateTask } = vi.hoisted(() => ({ duplicateTask: vi.fn() }));
vi.mock("../../../task/controllers/duplicate-task", () => ({
  default: duplicateTask,
}));

const action = {
  type: "copy_to_project",
  projectId: "project-2",
  columnId: "column-2",
} as const;

describe("copyToProject", () => {
  beforeEach(() => vi.clearAllMocks());

  it("copies as the acting user into the chosen project and column", async () => {
    duplicateTask.mockResolvedValue({});
    await expect(
      copyToProject.execute(action, executorContext()),
    ).resolves.toEqual({ status: "succeeded" });
    expect(duplicateTask).toHaveBeenCalledWith({
      taskId: "task-1",
      currentUserId: "user-1",
      canUpdateTasks: false,
      destination: { projectId: "project-2", columnId: "column-2" },
    });
  });

  it("refuses the task's own project", async () => {
    await expect(
      copyToProject.execute(
        action,
        executorContext({ task: { projectId: "project-2" } }),
      ),
    ).rejects.toThrow("Choose a different project");
    expect(duplicateTask).not.toHaveBeenCalled();
  });

  it.each([403, 404])("hides a %i as an unknown project", async (status) => {
    duplicateTask.mockRejectedValue(
      new HTTPException(status as 403, { message: "secret" }),
    );
    await expect(
      copyToProject.execute(action, executorContext()),
    ).rejects.toThrow("Project not found");
  });

  it("reports a bad column", async () => {
    duplicateTask.mockRejectedValue(
      new HTTPException(400, {
        message: "Column does not belong to the destination project",
      }),
    );
    await expect(
      copyToProject.execute(action, executorContext()),
    ).rejects.toThrow("Column does not belong");
  });
});
