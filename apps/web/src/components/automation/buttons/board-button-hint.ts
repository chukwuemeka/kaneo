import type { AutomationButton } from "./merge-button-states";
import { BOARD_RUN_LIMIT } from "./run-feedback";

type T = (key: string, options?: Record<string, unknown>) => string;

/**
 * Why a board button can't run right now, or null: no permission, the board
 * still loading, nothing on the board, or more tasks than one run takes.
 */
export function boardButtonHint(
  button: AutomationButton,
  visibleTasks: number | null,
  t: T,
): string | null {
  const NS = "tasks:automationButtons";
  if (!button.state.canRun)
    return t(`${NS}.reason.${button.state.reason ?? "permission"}`);
  if (visibleTasks === null) return t(`${NS}.boardLoading`);
  if (visibleTasks === 0) return t(`${NS}.noVisibleTasks`);
  if (visibleTasks > BOARD_RUN_LIMIT)
    return t(`${NS}.toast.tooMany`, { limit: BOARD_RUN_LIMIT });
  return null;
}
