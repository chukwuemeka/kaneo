import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { addLabel } from "./add-label";
import { executorContext } from "./test-context";

const { assignLabelToTask, findWorkspaceLabel, findTaskLabelCopy } = vi.hoisted(
  () => ({
    assignLabelToTask: vi.fn(),
    findWorkspaceLabel: vi.fn(),
    findTaskLabelCopy: vi.fn(),
  }),
);
vi.mock("../../../label/controllers/assign-label-to-task", () => ({
  default: assignLabelToTask,
}));
vi.mock("./label-target", () => ({ findWorkspaceLabel, findTaskLabelCopy }));

const action = { type: "add_label", labelId: "label-bug" } as const;

describe("addLabel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    findWorkspaceLabel.mockResolvedValue({ id: "label-bug", name: "bug" });
  });

  it("attaches the workspace label through the label controller", async () => {
    findTaskLabelCopy.mockResolvedValue(undefined);
    await addLabel.execute(action, executorContext());
    expect(findWorkspaceLabel).toHaveBeenCalledWith("label-bug", "workspace-1");
    expect(assignLabelToTask).toHaveBeenCalledWith(
      "label-bug",
      "task-1",
      "user-1",
    );
  });

  it("skips when the task already has the label", async () => {
    findTaskLabelCopy.mockResolvedValue({ id: "copy-1" });
    const result = await addLabel.execute(action, executorContext());
    expect(result.status).toBe("skipped");
    expect(assignLabelToTask).not.toHaveBeenCalled();
  });

  it("needs label:update", () => {
    expect(addLabel.permissions(action)).toEqual({ label: ["update"] });
  });
});
