import type { AutomationRun } from "@/fetchers/automation/types";
import type { Translate } from "@/components/automation/model/describe-automation";

const NS = "settings:automations.runLog";

// The one-line reason under a run that didn't succeed, or null.
export function runSummary(run: AutomationRun, t: Translate): string | null {
  if (run.status === "skipped") return t(`${NS}.skipped`);
  if (run.status === "loop_stopped") return t(`${NS}.loopStopped`);
  if (run.status !== "failed") return null;
  const failed = run.stepResults.find((step) => step.status === "failed");
  const error = failed?.error ?? run.error ?? "";
  if (!failed) return error || null;
  const total = Math.max(
    run.stepResults.reduce((max, step) => Math.max(max, step.index + 1), 0),
    failed.index + 1,
  );
  return t(`${NS}.stepFailed`, { step: failed.index + 1, total, error });
}
