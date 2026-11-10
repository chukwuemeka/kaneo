import createTimeEntry from "../../../time-entry/controllers/create-time-entry";
import type { AutomationAction } from "../../definition/actions";
import { type ActionExecutor, SUCCEEDED } from "../types";

type Action = Extract<AutomationAction, { type: "log_time" }>;

export const logTime: ActionExecutor<Action> = {
  permissions: () => ({ task: ["update"] }),
  async execute(action, { task, actingUserId, now }) {
    // A finished entry ending now, so no timer is left running.
    await createTimeEntry({
      taskId: task.id,
      userId: actingUserId,
      description: action.description,
      startTime: new Date(now.getTime() - action.durationMinutes * 60_000),
      endTime: now,
    });
    return SUCCEEDED;
  },
};
