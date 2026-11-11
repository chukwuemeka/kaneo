import type { AutomationRunSummary } from "@/lib/api/types";
import { i18n } from "@/lib/i18n";

export type RunToast = { message: string; kind: "success" | "error" | "info" };

/** The toast for a finished card-button run. */
export function runResultToast(
  name: string,
  summary: Pick<AutomationRunSummary, "status" | "stepResults" | "error">,
): RunToast {
  if (summary.status === "succeeded")
    return {
      message: i18n.t("mobile:taskDetail.automationButtons.toast.succeeded", {
        name,
      }),
      kind: "success",
    };
  if (summary.status === "skipped")
    return {
      message: i18n.t("mobile:taskDetail.automationButtons.toast.skipped", {
        name,
      }),
      kind: "info",
    };
  if (summary.status === "loop_stopped")
    return {
      message: i18n.t("mobile:taskDetail.automationButtons.toast.loopStopped", {
        name,
      }),
      kind: "error",
    };
  const failed = summary.stepResults.find((step) => step.status === "failed");
  const error =
    failed?.error ?? summary.error ?? i18n.t("mobile:common.somethingWrong");
  return {
    message: failed
      ? i18n.t("mobile:taskDetail.automationButtons.toast.failed", {
          name,
          step: failed.index + 1,
          error,
        })
      : i18n.t("mobile:taskDetail.automationButtons.toast.failedRun", {
          name,
          error,
        }),
    kind: "error",
  };
}
