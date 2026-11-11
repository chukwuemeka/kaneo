import { useNavigate } from "@tanstack/react-router";
import { ChevronDown, Zap } from "lucide-react";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuSeparator,
  MenuTrigger,
} from "@/components/ui/menu";
import { useAutomationButtons } from "@/hooks/queries/automation/use-automation-buttons";
import { useGetColumns } from "@/hooks/queries/column/use-get-columns";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { toast } from "@/lib/toast";
import { AutomationScopeContext } from "../references/automation-references";
import { boardTaskIds } from "./board-task-ids";
import { ButtonRunConfirmDialog } from "./button-run-confirm-dialog";
import type { AutomationButton } from "./merge-button-states";
import { hasDestructiveStep } from "./needs-confirm";
import { BOARD_RUN_LIMIT } from "./run-feedback";
import { type PendingRun, useButtonRunner } from "./use-button-runner";

type BoardButtonsMenuProps = {
  projectId: string;
  workspaceId: string;
  // The board as filtered right now; buttons run on exactly these tasks.
  board: Parameters<typeof boardTaskIds>[0];
};

const NS = "tasks:automationButtons";

// "Automate ▾" in the board header. Buttons load on first open so the
// board itself never waits on automation data.
export function BoardButtonsMenu({
  projectId,
  workspaceId,
  board,
}: BoardButtonsMenuProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { canUpdateProjects } = useWorkspacePermission();
  const canManage = canUpdateProjects();
  const [opened, setOpened] = useState(false);
  const buttons = useAutomationButtons(projectId, "manual_board", {
    enabled: opened,
  });
  const { data: columns } = useGetColumns(opened ? projectId : "");
  const shouldConfirm = useCallback(
    ({ button, count = 0 }: PendingRun) =>
      count > 1 || hasDestructiveStep(button.actions, columns ?? []),
    [columns],
  );
  const runner = useButtonRunner(projectId, shouldConfirm);

  const run = (button: AutomationButton) => {
    const taskIds = boardTaskIds(board);
    if (taskIds.length > BOARD_RUN_LIMIT) {
      toast.error(t(`${NS}.toast.tooMany`, { limit: BOARD_RUN_LIMIT }));
      return;
    }
    runner.request({ button, target: { taskIds }, count: taskIds.length });
  };

  const list = buttons.data ?? [];

  return (
    <AutomationScopeContext.Provider value={{ projectId, workspaceId }}>
      <Menu
        onOpenChange={(open) => {
          if (open) setOpened(true);
        }}
      >
        <MenuTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="sm"
              loading={runner.runningId !== null}
            />
          }
        >
          <Zap aria-hidden />
          {t(`${NS}.boardMenu`)}
          <ChevronDown aria-hidden />
        </MenuTrigger>
        <MenuPopup align="end" className="min-w-56">
          {buttons.isLoading && (
            <MenuItem disabled>{t(`${NS}.loading`)}</MenuItem>
          )}
          {buttons.isError && (
            <MenuItem disabled>{t(`${NS}.loadError`)}</MenuItem>
          )}
          {buttons.isSuccess && list.length === 0 && (
            <MenuItem disabled>{t(`${NS}.noBoardButtons`)}</MenuItem>
          )}
          {list.map((button) => (
            <MenuItem
              key={button.id}
              disabled={!button.state.canRun || runner.runningId !== null}
              title={
                button.state.canRun
                  ? undefined
                  : t(`${NS}.reason.${button.state.reason ?? "permission"}`)
              }
              onClick={() => run(button)}
            >
              {button.name}
            </MenuItem>
          ))}
          {canManage && (
            <>
              <MenuSeparator />
              <MenuItem
                onClick={() =>
                  navigate({
                    to: "/dashboard/settings/projects/$projectId/workflow",
                    params: { projectId },
                  })
                }
              >
                {t(`${NS}.manage`)}
              </MenuItem>
            </>
          )}
        </MenuPopup>
      </Menu>
      <ButtonRunConfirmDialog
        pending={runner.confirming}
        onConfirm={runner.confirm}
        onCancel={runner.cancel}
      />
    </AutomationScopeContext.Provider>
  );
}
