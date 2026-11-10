import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { createSubtask } from "./create-subtask";
import { executorContext } from "./test-context";

const { createTask, createTaskRelation } = vi.hoisted(() => ({
  createTask: vi.fn(),
  createTaskRelation: vi.fn(),
}));
vi.mock("../../../task/controllers/create-task", () => ({
  default: createTask,
}));
vi.mock("../../../task-relation/controllers/create-task-relation", () => ({
  default: createTaskRelation,
}));
vi.mock("./first-column", () => ({
  firstColumnSlug: vi.fn(async () => "backlog"),
}));

describe("createSubtask", () => {
  beforeEach(() => vi.clearAllMocks());

  it("creates a task in the first column and links it as a subtask", async () => {
    createTask.mockResolvedValue({ id: "task-2" });
    await createSubtask.execute(
      { type: "create_subtask", titleTemplate: "Review {{task.title}}" },
      executorContext(),
    );
    expect(createTask).toHaveBeenCalledWith({
      projectId: "project-1",
      currentUserId: "user-1",
      title: "Review Ship it",
      status: "backlog",
    });
    expect(createTaskRelation).toHaveBeenCalledWith({
      sourceTaskId: "task-1",
      targetTaskId: "task-2",
      relationType: "subtask",
      userId: "user-1",
      workspaceId: "workspace-1",
    });
  });
});
