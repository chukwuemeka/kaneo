import { Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "@/components/ui/menu";
import { useAutomationButtons } from "@/hooks/queries/automation/use-automation-buttons";
import { useGetColumns } from "@/hooks/queries/column/use-get-columns";
import { AutomationScopeContext } from "../references/automation-references";
import { AutomationButtonChip } from "./automation-button-chip";
import { ButtonRunConfirmDialog } from "./button-run-confirm-dialog";
import { hasDestructiveStep } from "./needs-confirm";
import { type PendingRun, useButtonRunner } from "./use-button-runner";

const VISIBLE = 4;
const NS = "tasks:automationButtons";

type CardButtonStripProps = {
  taskId: string;
  projectId: string;
  workspaceId: string;
};

// The project's card buttons under the task title: up to four inline, the
// rest under "More". Hidden when the project has none.
export function CardButtonStrip({
  taskId,
  projectId,
  workspaceId,
}: CardButtonStripProps) {
  const { t } = useTranslation();
  const { data: buttons = [] } = useAutomationButtons(projectId, "manual_card");
  const { data: columns } = useGetColumns(buttons.length ? projectId : "");
  const shouldConfirm = useCallback(
    ({ button }: PendingRun) =>
      hasDestructiveStep(button.actions, columns ?? []),
    [columns],
  );
  const runner = useButtonRunner(projectId, shouldConfirm);

  if (!buttons.length) return null;

  const busy = runner.runningId !== null;
  const runButton = (button: (typeof buttons)[number]) =>
    runner.request({ button, target: { taskId } });
  const overflow = buttons.slice(VISIBLE);

  return (
    <AutomationScopeContext.Provider value={{ projectId, workspaceId }}>
      <div
        role="group"
        aria-label={t(`${NS}.label`)}
        aria-busy={busy}
        className="flex flex-wrap items-center gap-1.5"
      >
        {buttons.slice(0, VISIBLE).map((button) => (
          <AutomationButtonChip
            key={button.id}
            button={button}
            running={runner.runningId === button.id}
            busy={busy}
            onRun={runButton}
          />
        ))}
        {overflow.length > 0 && (
          <Menu>
            <MenuTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  disabled={busy}
                />
              }
            >
              {t(`${NS}.more`)}
              <ChevronDown aria-hidden />
            </MenuTrigger>
            <MenuPopup align="start">
              {overflow.map((button) => (
                <MenuItem
                  key={button.id}
                  disabled={!button.state.canRun}
                  title={
                    button.state.canRun
                      ? undefined
                      : t(`${NS}.reason.${button.state.reason ?? "permission"}`)
                  }
                  onClick={() => runButton(button)}
                >
                  {button.name}
                </MenuItem>
              ))}
            </MenuPopup>
          </Menu>
        )}
        <Link
          to="/dashboard/settings/projects/$projectId/workflow"
          params={{ projectId }}
          search={{ runs: "all" }}
          className="rounded-sm px-1 text-muted-foreground text-xs underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          {t(`${NS}.runLog`)}
        </Link>
      </div>
      <ButtonRunConfirmDialog
        pending={runner.confirming}
        onConfirm={runner.confirm}
        onCancel={runner.cancel}
      />
    </AutomationScopeContext.Provider>
  );
}
