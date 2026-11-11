import type { AutomationAction } from "../../definition/actions";
import { sortColumns } from "../../sort/sort-columns";
import { type ActionExecutor, SUCCEEDED } from "../types";

type Action = Extract<AutomationAction, { type: "sort_column" }>;

// The runner calls each step once per task, but a sort covers the whole
// column. Every step context of one run shares the same `now` Date, so it
// keys the columns already sorted in that run without changing the runner.
const sortedInRun = new WeakMap<Date, Set<string>>();

export const sortColumn: ActionExecutor<Action> = {
  permissions: () => ({ task: ["update"] }),
  async execute(action, { automation, actingUserId, now }) {
    const key = `${action.columnId ?? "*"}:${action.by}:${action.direction}:${action.fieldId ?? ""}`;
    const done = sortedInRun.get(now) ?? new Set<string>();
    sortedInRun.set(now, done);
    if (done.has(key))
      return { status: "skipped", reason: "Column already sorted in this run" };
    done.add(key);
    await sortColumns(
      {
        projectId: automation.projectId,
        columnId: action.columnId,
        by: action.by,
        direction: action.direction,
        fieldId: action.fieldId,
      },
      actingUserId,
    );
    return SUCCEEDED;
  },
};
