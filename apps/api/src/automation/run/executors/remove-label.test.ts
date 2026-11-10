import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { removeLabel } from "./remove-label";
import { executorContext } from "./test-context";

const { unassignLabelFromTask, findWorkspaceLabel, findTaskLabelCopy } =
  vi.hoisted(() => ({
    unassignLabelFromTask: vi.fn(),
    findWorkspaceLabel: vi.fn(),
    findTaskLabelCopy: vi.fn(),
  }));
vi.mock("../../../label/controllers/unassign-label-from-task", () => ({
  default: unassignLabelFromTask,
}));
vi.mock("./label-target", () => ({ findWorkspaceLabel, findTaskLabelCopy }));

const action = { type: "remove_label", labelId: "label-bug" } as const;

describe("removeLabel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    findWorkspaceLabel.mockResolvedValue({ id: "label-bug", name: "bug" });
  });

  it("detaches the task copy of the label", async () => {
    findTaskLabelCopy.mockResolvedValue({ id: "copy-1" });
    await removeLabel.execute(action, executorContext());
    expect(findTaskLabelCopy).toHaveBeenCalledWith("task-1", "bug");
    expect(unassignLabelFromTask).toHaveBeenCalledWith("copy-1", "user-1");
  });

  it("skips when the task lacks the label", async () => {
    findTaskLabelCopy.mockResolvedValue(undefined);
    const result = await removeLabel.execute(action, executorContext());
    expect(result.status).toBe("skipped");
  });
});
