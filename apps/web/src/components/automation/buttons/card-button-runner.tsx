import { useCallback, useEffect } from "react";
import { useGetColumns } from "@/hooks/queries/column/use-get-columns";
import { AutomationScopeContext } from "../references/automation-references";
import { ButtonRunConfirmDialog } from "./button-run-confirm-dialog";
import { useCardButtonRequests } from "./card-button-requests-store";
import { hasDestructiveStep } from "./needs-confirm";
import { type PendingRun, useButtonRunner } from "./use-button-runner";

type CardButtonRunnerProps = { projectId: string; workspaceId: string };

// Runs one project's requested card buttons with the strip's confirm rule,
// toasts and per-task running state.
export function CardButtonRunner({
  projectId,
  workspaceId,
}: CardButtonRunnerProps) {
  const request = useCardButtonRequests((state) => state.request);
  const clear = useCardButtonRequests((state) => state.clear);
  const { data: columns, isSuccess } = useGetColumns(projectId);
  const shouldConfirm = useCallback(
    ({ button }: PendingRun) =>
      hasDestructiveStep(button.actions, columns ?? []),
    [columns],
  );
  const runner = useButtonRunner(projectId, `card:${projectId}`, shouldConfirm);
  const { request: run } = runner;

  useEffect(() => {
    // Wait for columns: a move into a final column must still confirm.
    if (!request || request.projectId !== projectId || !isSuccess) return;
    clear();
    run(request.run);
  }, [clear, isSuccess, projectId, request, run]);

  return (
    <AutomationScopeContext.Provider value={{ projectId, workspaceId }}>
      <ButtonRunConfirmDialog
        pending={runner.confirming}
        onConfirm={runner.confirm}
        onCancel={runner.cancel}
      />
    </AutomationScopeContext.Provider>
  );
}
