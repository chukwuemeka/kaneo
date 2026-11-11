import type { AutomationRunSummary } from "@/fetchers/automation/types";
import { HttpError } from "@/lib/http-error";

export const BOARD_RUN_LIMIT = 500;
// The API's error code for a board run over the cap.
export const BOARD_RUN_TOO_MANY_TASKS = "BOARD_RUN_TOO_MANY_TASKS";

const NS = "tasks:automationButtons.toast";

type T = (key: string, options?: Record<string, unknown>) => string;

export type RunFeedback = {
  variant: "success" | "error" | "info";
  message: string;
  // Offer "View run" when the log has something to explain.
  showRun: boolean;
};

/** The toast for a finished button run. Board runs name the task count. */
export function runFeedback(
  name: string,
  summary: Pick<
    AutomationRunSummary,
    "status" | "stepResults" | "error" | "taskCount"
  >,
  t: T,
  board = false,
): RunFeedback {
  if (summary.status === "succeeded")
    return {
      variant: "success",
      message: board
        ? t(`${NS}.succeededBoard`, { name, count: summary.taskCount })
        : t(`${NS}.succeeded`, { name }),
      showRun: false,
    };
  if (summary.status === "skipped")
    return {
      variant: "info",
      message: t(`${NS}.skipped`, { name }),
      showRun: false,
    };
  if (summary.status === "loop_stopped")
    return {
      variant: "error",
      message: t(`${NS}.loopStopped`, { name }),
      showRun: true,
    };
  const failed = summary.stepResults.find((step) => step.status === "failed");
  const error = failed?.error ?? summary.error ?? t(`${NS}.unknownError`);
  return {
    variant: "error",
    message: failed
      ? t(`${NS}.failed`, { name, step: failed.index + 1, error })
      : t(`${NS}.failedRun`, { name, error }),
    showRun: true,
  };
}

/** Friendly copy for a rejected run request. */
export function runErrorMessage(error: unknown, t: T): string {
  if (error instanceof HttpError) {
    if (error.status === 429) return t(`${NS}.rateLimited`);
    if (error.status === 403)
      return t("tasks:automationButtons.reason.permission");
    if (error.code === BOARD_RUN_TOO_MANY_TASKS)
      return t(`${NS}.tooMany`, { limit: BOARD_RUN_LIMIT });
    if (error.message) return error.message;
  }
  return t(`${NS}.unknownError`);
}
