import { Zap } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from "@/components/ui/context-menu";
import { useAutomationButtons } from "@/hooks/queries/automation/use-automation-buttons";
import { useCardButtonRequests } from "./card-button-requests-store";
import type { AutomationButton } from "./merge-button-states";
import { useRunningButtons } from "./running-buttons-store";

type RunButtonSubmenuProps = {
  taskId: string;
  projectId: string;
  workspaceId: string;
};

const NS = "tasks:automationButtons";

// "Run button ▸" in a task card's context menu. It mounts only while the
// menu is open, so buttons load on first open and come from the shared
// cache after that. Hidden when the project has no card buttons.
export function RunButtonSubmenu({
  taskId,
  projectId,
  workspaceId,
}: RunButtonSubmenuProps) {
  const { t } = useTranslation();
  const { data: buttons = [] } = useAutomationButtons(projectId, "manual_card");
  const running = useRunningButtons((state) => !!state.running[taskId]);
  const send = useCardButtonRequests((state) => state.send);

  if (!buttons.length) return null;

  const hint = (button: AutomationButton) => {
    if (!button.state.canRun)
      return t(`${NS}.reason.${button.state.reason ?? "permission"}`);
    return running ? t(`${NS}.alreadyRunning`) : null;
  };

  return (
    <>
      <ContextMenuSeparator />
      <ContextMenuSub>
        <ContextMenuSubTrigger>
          <Zap className="size-3.5 text-muted-foreground" />
          <span>{t(`${NS}.runButtonMenu`)}</span>
        </ContextMenuSubTrigger>
        <ContextMenuSubContent className="w-60">
          {buttons.map((button) => {
            const reason = hint(button);
            return (
              <ContextMenuItem
                key={button.id}
                // Stays focusable so keyboard users can read the reason.
                aria-disabled={reason ? true : undefined}
                closeOnClick={!reason}
                className={reason ? "cursor-not-allowed" : undefined}
                onClick={() => {
                  if (reason) return;
                  send({
                    projectId,
                    workspaceId,
                    run: { button, target: { taskId }, scope: taskId },
                  });
                }}
              >
                <span className="flex min-w-0 flex-col">
                  <span
                    className={
                      reason ? "truncate text-muted-foreground" : "truncate"
                    }
                  >
                    {button.name}
                  </span>
                  {reason && (
                    <span className="text-muted-foreground text-xs">
                      {reason}
                    </span>
                  )}
                </span>
              </ContextMenuItem>
            );
          })}
        </ContextMenuSubContent>
      </ContextMenuSub>
    </>
  );
}
