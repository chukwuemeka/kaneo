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
import countBoardMatches from "@/fetchers/automation/count-board-matches";
import { useAutomationButtons } from "@/hooks/queries/automation/use-automation-buttons";
import { useGetColumns } from "@/hooks/queries/column/use-get-columns";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { toast } from "@/lib/toast";
import { AutomationScopeContext } from "../references/automation-references";
import { boardButtonHint } from "./board-button-hint";
import { boardTaskIds } from "./board-task-ids";
import { ButtonMenuItem } from "./button-menu-item";
import { ButtonRunConfirmDialog } from "./button-run-confirm-dialog";
import type { AutomationButton } from "./merge-button-states";
import { hasDestructiveStep } from "./needs-confirm";
import { runErrorMessage } from "./run-feedback";
import { type PendingRun, useButtonRunner } from "./use-button-runner";

type BoardButtonsMenuProps = {
  projectId: string;
  workspaceId: string;
  // The board as filtered right now; buttons run on exactly these tasks.
  // Undefined while the board loads.
  board: Parameters<typeof boardTaskIds>[0];
};

const NS = "tasks:automationButtons";

// "Automate ▾" in the board header. Managers load buttons on first open so
// the board never waits on them; others load them up front, because the
// menu is hidden when there is nothing they could pick.
export function BoardButtonsMenu({
  projectId,
  workspaceId,
  board,
}: BoardButtonsMenuProps) {
  const { t } = useTranslation();
  const tr = useCallback(
    (key: string, options?: Record<string, unknown>) =>
      t(key, options) as string,
    [t],
  );
  const navigate = useNavigate();
  const { canUpdateProjects } = useWorkspacePermission();
  const canManage = canUpdateProjects();
  const [opened, setOpened] = useState(false);
  const [counting, setCounting] = useState(false);
  const buttons = useAutomationButtons(projectId, "manual_board", {
    enabled: opened || !canManage,
  });
  const { data: columns } = useGetColumns(opened ? projectId : "");
  const shouldConfirm = useCallback(
    ({ button, count = 0 }: PendingRun) =>
      count > 1 || hasDestructiveStep(button.actions, columns ?? []),
    [columns],
  );
  const runner = useButtonRunner(
    projectId,
    `board:${projectId}`,
    shouldConfirm,
  );
  const busy = counting || runner.runningId !== null;

  const list = buttons.data ?? [];
  if (!canManage && list.length === 0) return null;

  const visibleTasks = board ? boardTaskIds(board).length : null;

  // Asks the API how many visible tasks match the button's conditions, so
  // the confirm names the tasks that will actually change.
  const pick = async (button: AutomationButton) => {
    if (busy) return;
    const target = { taskIds: boardTaskIds(board) };
    setCounting(true);
    try {
      const { matchingCount } = await countBoardMatches(button.id, target);
      if (matchingCount === 0) {
        toast.info(t(`${NS}.toast.noMatches`, { name: button.name }));
        return;
      }
      runner.request({ button, target, count: matchingCount });
    } catch (error) {
      toast.error(runErrorMessage(error, tr));
    } finally {
      setCounting(false);
    }
  };

  return (
    <AutomationScopeContext.Provider value={{ projectId, workspaceId }}>
      <Menu
        onOpenChange={(open) => {
          if (open) setOpened(true);
        }}
      >
        <MenuTrigger
          render={
            <Button type="button" variant="ghost" size="sm" loading={busy} />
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
            <ButtonMenuItem
              key={button.id}
              label={button.name}
              hint={boardButtonHint(button, visibleTasks, tr)}
              onRun={() => void pick(button)}
            />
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
