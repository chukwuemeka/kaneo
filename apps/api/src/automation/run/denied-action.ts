import type { AutomationAction } from "../definition/actions";
import { executorFor } from "./executors";
import type { PermissionCheck } from "./member-permissions";

/** Index of the first action with no executor yet, or -1. */
export function firstUnsupportedAction(
  actions: readonly AutomationAction[],
): number {
  return actions.findIndex((action) => executorFor(action) === undefined);
}

/**
 * Index of the first action the member may not run, or -1 when they may run
 * them all. An unsupported action counts as denied, so `canRun` is false for
 * a button that could never finish. Buttons are enabled only at -1.
 */
export function firstDeniedAction(
  actions: readonly AutomationAction[],
  can: PermissionCheck,
): number {
  return actions.findIndex((action) => {
    const executor = executorFor(action);
    return executor === undefined || !can(executor.permissions(action));
  });
}
