import { useNavigate } from "@tanstack/react-router";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import type { RunAutomationTarget } from "@/fetchers/automation/types";
import { useRunAutomation } from "@/hooks/mutations/automation/use-run-automation";
import { toast } from "@/lib/toast";
import type { AutomationButton } from "./merge-button-states";
import { useRunningButtons } from "./running-buttons-store";
import { runErrorMessage, runFeedback } from "./run-feedback";

export type PendingRun = {
  button: AutomationButton;
  target: RunAutomationTarget;
  // Tasks the run will change; set for board runs.
  count?: number;
  // Overrides the hook's scope, for a runner shared across tasks.
  scope?: string;
};

/**
 * Runs card and board buttons with the design's feedback: a confirm step when
 * `shouldConfirm` says so, one run at a time, and a toast with the summary.
 */
export function useButtonRunner(
  projectId: string,
  // One run at a time per scope: the task id, or `board:<projectId>`.
  scope: string,
  shouldConfirm: (run: PendingRun) => boolean,
) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { mutateAsync } = useRunAutomation(projectId);
  const [confirming, setConfirming] = useState<PendingRun | null>(null);
  const runningId = useRunningButtons((state) => state.running[scope] ?? null);

  const run = useCallback(
    async ({ button, target, count, scope: own }: PendingRun) => {
      const runScope = own ?? scope;
      const { start, finish } = useRunningButtons.getState();
      if (!start(runScope, button.id)) return;
      const tr = (key: string, options?: Record<string, unknown>) =>
        t(key, options) as string;
      try {
        const summary = await mutateAsync({ id: button.id, target });
        const feedback = runFeedback(button.name, summary, tr, count != null);
        toast[feedback.variant](feedback.message, {
          action: feedback.showRun
            ? {
                label: t("tasks:automationButtons.toast.viewRun"),
                onClick: () =>
                  navigate({
                    to: "/dashboard/settings/projects/$projectId/workflow",
                    params: { projectId },
                    search: { runs: button.id },
                  }),
              }
            : undefined,
        });
      } catch (error) {
        toast.error(runErrorMessage(error, tr));
      } finally {
        finish(runScope);
      }
    },
    [mutateAsync, navigate, projectId, scope, t],
  );

  const request = useCallback(
    (pending: PendingRun) => {
      // The API is authoritative; this only spares a request we know fails.
      const busy = useRunningButtons.getState().running[pending.scope ?? scope];
      if (!pending.button.state.canRun || busy) return;
      if (shouldConfirm(pending)) setConfirming(pending);
      else void run(pending);
    },
    [run, scope, shouldConfirm],
  );

  const confirm = useCallback(() => {
    const pending = confirming;
    setConfirming(null);
    if (pending) void run(pending);
  }, [confirming, run]);

  const cancel = useCallback(() => setConfirming(null), []);

  return {
    request,
    confirming,
    confirm,
    cancel,
    runningId,
  };
}
