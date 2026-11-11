import { useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useAutomationButtons } from "@/hooks/queries/automation/use-automation-buttons";
import { useGetColumns } from "@/hooks/queries/column/use-get-columns";
import { AutomationScopeContext } from "../references/automation-references";
import { ButtonRunConfirmDialog } from "./button-run-confirm-dialog";
import { hasDestructiveStep } from "./needs-confirm";
import { type PendingRun, useButtonRunner } from "./use-button-runner";

type CardButtonCommandsOptions = {
  projectId: string | undefined;
  workspaceId: string | undefined;
  taskId: string | undefined;
  // Load only while the palette is open.
  enabled: boolean;
};

export type CardButtonCommand = {
  value: string;
  label: string;
  onRun: () => void;
};

// "Run button: Ship it" entries for the open task, plus the confirm dialog
// they need, which must outlive the palette closing.
export function useCardButtonCommands({
  projectId = "",
  workspaceId = "",
  taskId,
  enabled,
}: CardButtonCommandsOptions) {
  const { t } = useTranslation();
  const active = enabled && !!taskId && !!projectId;
  const { data: buttons } = useAutomationButtons(projectId, "manual_card", {
    enabled: active,
  });
  const { data: columns } = useGetColumns(active ? projectId : "");
  const shouldConfirm = useCallback(
    ({ button }: PendingRun) =>
      hasDestructiveStep(button.actions, columns ?? []),
    [columns],
  );
  const runner = useButtonRunner(projectId, taskId ?? "", shouldConfirm);
  const { request, runningId } = runner;

  const items = useMemo<CardButtonCommand[]>(
    () =>
      // Nothing to offer while a button is already running on this task.
      taskId && !runningId
        ? (buttons ?? [])
            .filter((button) => button.state.canRun)
            .map((button) => ({
              value: `automation-button-${button.id}`,
              label: t("tasks:automationButtons.runButton", {
                name: button.name,
              }),
              onRun: () => request({ button, target: { taskId } }),
            }))
        : [],
    [buttons, request, runningId, t, taskId],
  );

  const dialog = projectId ? (
    <AutomationScopeContext.Provider value={{ projectId, workspaceId }}>
      <ButtonRunConfirmDialog
        pending={runner.confirming}
        onConfirm={runner.confirm}
        onCancel={runner.cancel}
      />
    </AutomationScopeContext.Provider>
  ) : null;

  return { items, dialog };
}
