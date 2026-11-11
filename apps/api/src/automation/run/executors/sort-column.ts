import type { AutomationAction } from "../../definition/actions";
import { sortColumns } from "../../sort/sort-columns";
import { type ActionExecutor, SUCCEEDED } from "../types";

type Action = Extract<AutomationAction, { type: "sort_column" }>;

export const sortColumn: ActionExecutor<Action> = {
  permissions: () => ({ task: ["update"] }),
  scope: "run",
  async execute(action, { automation, actingUserId }) {
    const moved = await sortColumns(
      {
        projectId: automation.projectId,
        columnId: action.columnId,
        by: action.by,
        direction: action.direction,
        fieldId: action.fieldId,
      },
      actingUserId,
    );
    return moved.length > 0
      ? SUCCEEDED
      : { status: "skipped", reason: "Already in order" };
  },
};
