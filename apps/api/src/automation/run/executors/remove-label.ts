import unassignLabelFromTask from "../../../label/controllers/unassign-label-from-task";
import type { AutomationAction } from "../../definition/actions";
import { type ActionExecutor, SUCCEEDED } from "../types";
import { findTaskLabelCopy, findWorkspaceLabel } from "./label-target";

type Action = Extract<AutomationAction, { type: "remove_label" }>;

export const removeLabel: ActionExecutor<Action> = {
  permissions: () => ({ label: ["update"] }),
  async execute(action, { task, workspaceId, actingUserId }) {
    const label = await findWorkspaceLabel(action.labelId, workspaceId);
    const copy = await findTaskLabelCopy(task.id, label.name);
    if (!copy) return { status: "skipped", reason: "Label not on the task" };
    await unassignLabelFromTask(copy.id, actingUserId);
    return SUCCEEDED;
  },
};
