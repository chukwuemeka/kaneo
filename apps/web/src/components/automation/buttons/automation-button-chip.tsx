import { Zap } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { AutomationButton } from "./merge-button-states";

type AutomationButtonChipProps = {
  button: AutomationButton;
  running: boolean;
  busy: boolean;
  onRun: (button: AutomationButton) => void;
};

// One card button. A button the viewer can't run stays focusable (via
// aria-disabled) so keyboard and pointer users can both read why.
export function AutomationButtonChip({
  button,
  running,
  busy,
  onRun,
}: AutomationButtonChipProps) {
  const { t } = useTranslation();
  const reason = button.state.canRun
    ? null
    : t(
        `tasks:automationButtons.reason.${button.state.reason ?? "permission"}`,
      );

  const chip = (
    <Button
      type="button"
      variant="outline"
      size="xs"
      loading={running}
      disabled={busy && !running}
      aria-disabled={reason ? true : undefined}
      aria-label={t("tasks:automationButtons.runButton", { name: button.name })}
      className={reason ? "cursor-not-allowed opacity-60" : undefined}
      onClick={() => {
        if (!reason) onRun(button);
      }}
    >
      <Zap aria-hidden />
      <span className="max-w-40 truncate">{button.name}</span>
    </Button>
  );

  if (!reason) return chip;
  return (
    <Tooltip>
      <TooltipTrigger render={chip} />
      <TooltipContent>{reason}</TooltipContent>
    </Tooltip>
  );
}
