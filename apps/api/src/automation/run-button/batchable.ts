import type { AutomationAction } from "../definition/actions";

// Actions a board run can apply as one bulk write per step. Anything else
// runs task by task through the runner.
const BATCHABLE = new Set<AutomationAction["type"]>([
  "set_priority",
  "unassign",
  "clear_due_date",
  "sort_column",
]);

export function isBatchable(actions: readonly AutomationAction[]): boolean {
  return actions.length > 0 && actions.every((a) => BATCHABLE.has(a.type));
}
