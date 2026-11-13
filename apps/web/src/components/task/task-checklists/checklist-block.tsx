import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Progress } from "@/components/ui/progress";
import createChecklistItem from "@/fetchers/checklist/create-checklist-item";
import deleteChecklist from "@/fetchers/checklist/delete-checklist";
import deleteChecklistItem from "@/fetchers/checklist/delete-checklist-item";
import renameChecklist from "@/fetchers/checklist/rename-checklist";
import reorderChecklistItems from "@/fetchers/checklist/reorder-checklist-items";
import updateChecklistItem from "@/fetchers/checklist/update-checklist-item";
import {
  deleteChecklistPatch,
  deleteItemPatch,
  renameChecklistPatch,
  reorderItemsPatch,
  updateItemPatch,
} from "@/hooks/mutations/checklist/checklist-patches";
import useChecklistMutation from "@/hooks/mutations/checklist/use-checklist-mutation";
import type { Checklist } from "@/types/checklist";
import { ChecklistItemRow } from "./checklist-item-row";
import { checklistProgress } from "./checklist-progress";
import { InlineTitleInput } from "./inline-title-input";
import { moveId } from "./move-id";
import { rowIconButtonClass } from "./row-icon-button-class";

type ChecklistBlockProps = {
  taskId: string;
  checklist: Checklist;
  canEdit: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMove: (direction: -1 | 1) => void;
};

export function ChecklistBlock({
  taskId,
  checklist,
  canEdit,
  canMoveUp,
  canMoveDown,
  onMove,
}: ChecklistBlockProps) {
  const { t } = useTranslation();
  const [isRenaming, setIsRenaming] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const rename = useChecklistMutation(renameChecklist, renameChecklistPatch);
  const remove = useChecklistMutation(deleteChecklist, deleteChecklistPatch);
  const addItem = useChecklistMutation(createChecklistItem);
  const updateItem = useChecklistMutation(updateChecklistItem, updateItemPatch);
  const deleteItem = useChecklistMutation(deleteChecklistItem, deleteItemPatch);
  const reorderItems = useChecklistMutation(
    reorderChecklistItems,
    reorderItemsPatch,
  );

  const checklistId = checklist.id;
  const { completed, total, percent } = checklistProgress(checklist.items);
  const itemIds = checklist.items.map((item) => item.id);

  return (
    <div className="group/checklist flex flex-col gap-1">
      <div className="flex min-h-7 items-center gap-2 px-2">
        {isRenaming ? (
          <div className="min-w-0 flex-1">
            <InlineTitleInput
              initialValue={checklist.title}
              placeholder={t("tasks:checklists.titlePlaceholder")}
              ariaLabel={t("tasks:checklists.rename")}
              maxLength={200}
              onSave={(title) => {
                rename.mutate({ taskId, checklistId, title });
                setIsRenaming(false);
              }}
              onCancel={() => setIsRenaming(false)}
            />
          </div>
        ) : (
          <button
            type="button"
            disabled={!canEdit}
            className="min-w-0 truncate rounded-sm text-left font-medium text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default"
            onClick={() => setIsRenaming(true)}
          >
            {checklist.title}
          </button>
        )}
        <span className="shrink-0 text-muted-foreground text-xs tabular-nums">
          {t("tasks:checklists.progress", { completed, total })}
        </span>
        <span className="flex-1" />
        {canEdit && !isRenaming && (
          <div className="group flex items-center">
            <button
              type="button"
              className={rowIconButtonClass}
              disabled={!canMoveUp}
              aria-label={t("tasks:checklists.moveUp")}
              onClick={() => onMove(-1)}
            >
              <ArrowUp className="size-3" />
            </button>
            <button
              type="button"
              className={rowIconButtonClass}
              disabled={!canMoveDown}
              aria-label={t("tasks:checklists.moveDown")}
              onClick={() => onMove(1)}
            >
              <ArrowDown className="size-3" />
            </button>
            <button
              type="button"
              className={rowIconButtonClass}
              aria-label={t("tasks:checklists.delete")}
              onClick={() => {
                if (
                  checklist.items.length === 0 ||
                  window.confirm(
                    t("tasks:checklists.deleteConfirm", {
                      title: checklist.title,
                    }),
                  )
                ) {
                  remove.mutate({ taskId, checklistId });
                }
              }}
            >
              <Trash2 className="size-3" />
            </button>
          </div>
        )}
      </div>

      {total > 0 && (
        <Progress
          value={percent}
          aria-label={t("tasks:checklists.progressLabel", {
            title: checklist.title,
          })}
          className="px-2"
        />
      )}

      <div className="flex flex-col">
        {checklist.items.map((item, index) => (
          <ChecklistItemRow
            key={item.id}
            item={item}
            canEdit={canEdit}
            canMoveUp={index > 0}
            canMoveDown={index < checklist.items.length - 1}
            onToggle={(isCompleted) =>
              updateItem.mutate({
                taskId,
                checklistId,
                itemId: item.id,
                isCompleted,
              })
            }
            onRename={(title) =>
              updateItem.mutate({
                taskId,
                checklistId,
                itemId: item.id,
                title,
              })
            }
            onDelete={() =>
              deleteItem.mutate({ taskId, checklistId, itemId: item.id })
            }
            onMove={(direction) => {
              const next = moveId(itemIds, item.id, direction);
              if (next)
                reorderItems.mutate({ taskId, checklistId, itemIds: next });
            }}
          />
        ))}
      </div>

      {canEdit &&
        (isAdding ? (
          <div className="px-2">
            <InlineTitleInput
              keepOpen
              placeholder={t("tasks:checklists.itemPlaceholder")}
              ariaLabel={t("tasks:checklists.addItem")}
              maxLength={500}
              onSave={(title) => addItem.mutate({ taskId, checklistId, title })}
              onCancel={() => setIsAdding(false)}
            />
          </div>
        ) : (
          <button
            type="button"
            className="flex w-fit items-center gap-1.5 rounded-md px-2 py-1 text-muted-foreground text-xs outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => setIsAdding(true)}
          >
            <Plus className="size-3" />
            {t("tasks:checklists.addItem")}
          </button>
        ))}
    </div>
  );
}
