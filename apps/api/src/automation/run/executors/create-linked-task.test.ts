import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { createLinkedTask } from "./create-linked-task";
import { executorContext } from "./test-context";

const { findFirst, createTask, createTaskRelation, canAccess } = vi.hoisted(
  () => ({
    canAccess: vi.fn(),
    findFirst: vi.fn(),
    createTask: vi.fn(),
    createTaskRelation: vi.fn(),
  }),
);
vi.mock("../../../project-access/can-access-project", () => ({
  canAccessProject: canAccess,
}));
vi.mock("../../../database", () => ({
  default: { query: { projectTable: { findFirst } } },
}));
vi.mock("../../../task/controllers/create-task", () => ({
  default: createTask,
}));
vi.mock("../../../task-relation/controllers/create-task-relation", () => ({
  default: createTaskRelation,
}));
vi.mock("./first-column", () => ({
  firstColumnSlug: vi.fn(async () => "to-do"),
}));

const action = {
  type: "create_linked_task",
  titleTemplate: "Follow up on {{task.number}}",
  relationType: "blocks",
  targetProjectId: "project-2",
} as const;

describe("createLinkedTask", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    canAccess.mockResolvedValue(true);
  });

  it("creates the task in the target project and relates it", async () => {
    findFirst.mockResolvedValue({ id: "project-2" });
    createTask.mockResolvedValue({ id: "task-9" });
    await createLinkedTask.execute(action, executorContext());
    expect(createTask).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId: "project-2",
        title: "Follow up on 7",
      }),
    );
    expect(createTaskRelation).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceTaskId: "task-1",
        targetTaskId: "task-9",
        relationType: "blocks",
      }),
    );
  });

  it("refuses a private project the actor cannot see", async () => {
    findFirst.mockResolvedValue({ id: "project-2" });
    canAccess.mockResolvedValue(false);
    await expect(
      createLinkedTask.execute(action, executorContext()),
    ).rejects.toThrow("Project not found");
    expect(canAccess).toHaveBeenCalledWith("user-1", "project-2");
    expect(createTask).not.toHaveBeenCalled();
  });

  it("fails for a project outside the workspace", async () => {
    findFirst.mockResolvedValue(undefined);
    await expect(
      createLinkedTask.execute(action, executorContext()),
    ).rejects.toThrow("Project not found");
    expect(createTask).not.toHaveBeenCalled();
  });
});
