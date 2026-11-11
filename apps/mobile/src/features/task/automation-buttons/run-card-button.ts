import type { AutomationRunSummary } from "@/lib/api/types";
import { i18n } from "@/lib/i18n";

import { runResultToast, type RunToast } from "./run-result";

/** Queries a card-button run can change: the task, its activity, and the buttons' states. */
export function runInvalidationKeys(taskId: string, projectId: string) {
  return [
    // Same keys as qk.task / qk.taskExtras; imported literally so this
    // module stays free of React Native for tests.
    ["task", taskId],
    ["taskExtras", taskId],
    ["cardButtons", projectId],
  ] as const;
}

/** Friendly copy for a failed request; the client already words network failures. */
export function runErrorMessage(error: unknown): string {
  // Duck-typed ApiError: the client module pulls in Expo.
  if ((error as { status?: number } | null)?.status === 403)
    return i18n.t("mobile:taskDetail.automationButtons.reason.permission");
  if (error instanceof Error && error.message) return error.message;
  return i18n.t("mobile:common.somethingWrong");
}

/** Runs a card button and returns the toast to show, never throwing. */
export async function runCardButton(
  button: { id: string; name: string },
  taskId: string,
  run: (automationId: string, taskId: string) => Promise<AutomationRunSummary>,
): Promise<RunToast> {
  try {
    return runResultToast(button.name, await run(button.id, taskId));
  } catch (error) {
    return { message: runErrorMessage(error), kind: "error" };
  }
}
