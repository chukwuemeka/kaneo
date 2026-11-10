import { ArrowDown, ArrowUp, X } from "lucide-react";
import { type KeyboardEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { sectionRowClass } from "@/components/task/sections/section-row-class";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/cn";
import type { ChecklistItem } from "@/types/checklist";
import { InlineTitleInput } from "./inline-title-input";
import { rowIconButtonClass } from "./row-icon-button-class";

type ChecklistItemRowProps = {
  item: ChecklistItem;
  canEdit: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onToggle: (isCompleted: boolean) => void;
  onRename: (title: string) => void;
  onDelete: () => void;
  onMove: (direction: -1 | 1) => void;
};

export function ChecklistItemRow({
  item,
  canEdit,
  canMoveUp,
  canMoveDown,
  onToggle,
  onRename,
  onDelete,
  onMove,
}: ChecklistItemRowProps) {
  const { t } = useTranslation();
  const [isEditing, setIsEditing] = useState(false);

  const onTitleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!event.altKey) return;
    if (event.key === "ArrowUp" && canMoveUp) {
      event.preventDefault();
      onMove(-1);
    } else if (event.key === "ArrowDown" && canMoveDown) {
      event.preventDefault();
      onMove(1);
    }
  };

  return (
    <div className={sectionRowClass} data-testid="checklist-item">
      <Checkbox
        checked={item.isCompleted}
        disabled={!canEdit}
        aria-label={t("tasks:checklists.completeItem", { title: item.title })}
        onCheckedChange={(checked) => onToggle(checked === true)}
      />
      {isEditing ? (
        <div className="min-w-0 flex-1">
          <InlineTitleInput
            initialValue={item.title}
            placeholder={t("tasks:checklists.itemPlaceholder")}
            ariaLabel={t("tasks:checklists.renameItem")}
            maxLength={500}
            onSave={(title) => {
              onRename(title);
              setIsEditing(false);
            }}
            onCancel={() => setIsEditing(false)}
          />
        </div>
      ) : (
        <button
          type="button"
          disabled={!canEdit}
          aria-keyshortcuts={canEdit ? "Alt+ArrowUp Alt+ArrowDown" : undefined}
          title={canEdit ? t("tasks:checklists.editItemHint") : undefined}
          className={cn(
            "min-w-0 flex-1 truncate rounded-sm text-left text-[13px] text-foreground/85 outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default",
            item.isCompleted && "text-muted-foreground line-through",
          )}
          onClick={() => setIsEditing(true)}
          onKeyDown={onTitleKeyDown}
        >
          {item.title}
        </button>
      )}
      {canEdit && !isEditing && (
        <>
          <button
            type="button"
            className={rowIconButtonClass}
            disabled={!canMoveUp}
            aria-label={t("tasks:checklists.moveItemUp")}
            onClick={() => onMove(-1)}
          >
            <ArrowUp className="size-3" />
          </button>
          <button
            type="button"
            className={rowIconButtonClass}
            disabled={!canMoveDown}
            aria-label={t("tasks:checklists.moveItemDown")}
            onClick={() => onMove(1)}
          >
            <ArrowDown className="size-3" />
          </button>
          <button
            type="button"
            className={rowIconButtonClass}
            aria-label={t("tasks:checklists.deleteItem")}
            onClick={onDelete}
          >
            <X className="size-3" />
          </button>
        </>
      )}
    </div>
  );
}
