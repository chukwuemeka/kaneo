import { GripVertical, Play } from "lucide-react";
import type { DragEvent, KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import type { Automation } from "@/fetchers/automation/types";
import { cn } from "@/lib/cn";
import { isButtonKind } from "@/components/automation/model/automation-draft";
import { useReferenceProviders } from "@/components/automation/references/use-reference-providers";
import { useDescribeAutomation } from "@/components/automation/references/use-describe-automation";
import { AutomationRowMenu } from "./automation-row-menu";

type AutomationRowProps = {
  automation: Automation;
  canEdit: boolean;
  hintId: string;
  dragging: boolean;
  onMove: (direction: -1 | 1) => void;
  onDragStart: () => void;
  onDrop: () => void;
  onToggle: (enabled: boolean) => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onViewRuns: () => void;
  onDelete: () => void;
};

const NS = "settings:automations.row";

export function AutomationRow({
  automation,
  canEdit,
  hintId,
  dragging,
  onMove,
  onDragStart,
  onDrop,
  onToggle,
  onEdit,
  onDuplicate,
  onViewRuns,
  onDelete,
}: AutomationRowProps) {
  const { t } = useTranslation();
  const sentence = useDescribeAutomation(automation);
  const isButton = isButtonKind(automation.kind);
  const { trigger } = automation;
  const isIntegration =
    trigger.kind === "event" && trigger.event === "integration";
  const providers = useReferenceProviders(isIntegration);
  const repositoryDisconnected =
    isIntegration &&
    !providers.isLoading &&
    !providers.items.includes(trigger.integrationType);

  // Alt+↑/↓ per the design; plain arrows also work while the handle has focus.
  const handleKey = (event: KeyboardEvent) => {
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      onMove(event.key === "ArrowUp" ? -1 : 1);
    }
  };

  const content = (
    <>
      {isButton ? (
        <Badge variant="outline" className="me-2 gap-1">
          <Play aria-hidden className="size-3" />
          {automation.name}
        </Badge>
      ) : null}
      <span className={cn(!automation.enabled && "text-muted-foreground")}>
        {isButton ? sentence : automation.name}
      </span>
      {!isButton && automation.name !== sentence ? (
        <span className="block text-muted-foreground text-xs">{sentence}</span>
      ) : null}
      {repositoryDisconnected ? (
        <Badge variant="warning" className="ms-2">
          {t(`${NS}.repositoryDisconnected`)}
        </Badge>
      ) : null}
    </>
  );

  return (
    <li
      className={cn(
        "flex items-center gap-2 px-3 py-2.5",
        dragging && "opacity-50",
      )}
      onDragOver={(event: DragEvent) => canEdit && event.preventDefault()}
      onDrop={(event: DragEvent) => {
        event.preventDefault();
        onDrop();
      }}
    >
      {canEdit ? (
        <button
          type="button"
          draggable
          className="cursor-grab rounded p-0.5 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={t(`${NS}.dragHandle`, { name: automation.name })}
          aria-describedby={hintId}
          onKeyDown={handleKey}
          onDragStart={(event) => {
            event.dataTransfer.effectAllowed = "move";
            onDragStart();
          }}
        >
          <GripVertical aria-hidden className="size-4" />
        </button>
      ) : null}
      <span
        aria-hidden
        className={cn(
          "size-2 shrink-0 rounded-full",
          automation.enabled ? "bg-primary" : "border border-muted-foreground",
        )}
      />
      {canEdit ? (
        <button
          type="button"
          className="min-w-0 flex-1 rounded text-start text-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          onClick={onEdit}
        >
          {content}
        </button>
      ) : (
        <div className="min-w-0 flex-1 text-sm">{content}</div>
      )}
      {canEdit ? (
        <>
          <Switch
            checked={automation.enabled}
            aria-label={t(`${NS}.enable`, { name: automation.name })}
            onCheckedChange={(checked) => onToggle(checked)}
          />
          <AutomationRowMenu
            name={automation.name}
            onEdit={onEdit}
            onDuplicate={onDuplicate}
            onViewRuns={onViewRuns}
            onDelete={onDelete}
          />
        </>
      ) : null}
    </li>
  );
}
