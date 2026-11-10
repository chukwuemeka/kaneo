import assignLabelToTask from "../../../label/controllers/assign-label-to-task";
import type { AutomationAction } from "../../definition/actions";
import { type ActionExecutor, SUCCEEDED } from "../types";
import { findTaskLabelCopy, findWorkspaceLabel } from "./label-target";

type Action = Extract<AutomationAction, { type: "add_label" }>;

export const addLabel: ActionExecutor<Action> = {
  permissions: () => ({ label: ["update"] }),
  async execute(action, { task, workspaceId, actingUserId }) {
    const label = await findWorkspaceLabel(action.labelId, workspaceId);
    if (await findTaskLabelCopy(task.id, label.name))
      return { status: "skipped", reason: "Label already on the task" };
    await assignLabelToTask(label.id, task.id, actingUserId);
    return SUCCEEDED;
  },
};
