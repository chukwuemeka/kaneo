import type { AutomationAction } from "../definition/actions";
import { executorFor } from "./executors";
import type { PermissionCheck } from "./member-permissions";

/**
 * Index of the first action the member may not run, or -1 when they may run
 * them all. Buttons are enabled only when this is -1 (`canRun`).
 */
export function firstDeniedAction(
  actions: readonly AutomationAction[],
  can: PermissionCheck,
): number {
  return actions.findIndex((action) => {
    const executor = executorFor(action);
    return executor !== undefined && !can(executor.permissions(action));
  });
}
