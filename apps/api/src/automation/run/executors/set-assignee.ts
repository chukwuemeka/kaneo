import updateTaskAssignee from "../../../task/controllers/update-task-assignee";
import type { AutomationAction } from "../../definition/actions";
import { type ActionExecutor, AutomationStepError, SUCCEEDED } from "../types";

type Action = Extract<AutomationAction, { type: "set_assignee" }>;

const MANUAL_KINDS = new Set(["manual_card", "manual_board"]);

export const setAssignee: ActionExecutor<Action> = {
  permissions: () => ({ task: ["assign"] }),
  async execute(action, { task, automation, actingUserId, runnerUserId }) {
    let userId: string;
    if (action.assignee.kind === "actor") {
      // "Assign to me" means whoever pressed the button.
      if (!MANUAL_KINDS.has(automation.kind) || !runnerUserId)
        throw new AutomationStepError(
          "Assigning to the runner only works on card and board buttons",
        );
      userId = runnerUserId;
    } else {
      userId = action.assignee.userId;
    }
    if (task.userId === userId)
      return { status: "skipped", reason: "Already assigned" };

    await updateTaskAssignee({
      id: task.id,
      userId,
      currentUserId: actingUserId,
    });
    return SUCCEEDED;
  },
};
