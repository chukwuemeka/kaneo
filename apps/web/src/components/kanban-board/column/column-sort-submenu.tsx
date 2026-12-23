import { ArrowDownWideNarrow } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  ContextMenuItem,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from "@/components/ui/context-menu";
import { useSortColumn } from "@/hooks/mutations/column/use-sort-column";
import { useBoardSort } from "@/hooks/use-board-sort";
import { toast } from "@/lib/toast";
import { COLUMN_SORT_OPTIONS } from "./column-sort-options";

type ColumnSortSubmenuProps = {
  projectId: string;
  columnId: string;
};

export function ColumnSortSubmenu({
  projectId,
  columnId,
}: ColumnSortSubmenuProps) {
  const { t } = useTranslation();
  const { mutateAsync: sortColumn } = useSortColumn();
  const { sort } = useBoardSort(projectId);

  const run = async (option: (typeof COLUMN_SORT_OPTIONS)[number]) => {
    try {
      await sortColumn({
        projectId,
        columnId,
        by: option.by,
        direction: option.direction,
      });
    } catch (error) {
      toast.error(
        error instanceof Error && error.message
          ? error.message
          : t("tasks:kanban.sort.error"),
      );
    }
  };

  return (
    <ContextMenuSub>
      <ContextMenuSubTrigger>
        <ArrowDownWideNarrow className="size-3.5 text-muted-foreground" />
        <span>{t("tasks:kanban.sort.label")}</span>
      </ContextMenuSubTrigger>
      <ContextMenuSubContent>
        {sort.field !== "position" && (
          <p className="max-w-56 px-2 py-1.5 text-muted-foreground text-xs">
            {t("tasks:kanban.sort.viewSortNote")}
          </p>
        )}
        {COLUMN_SORT_OPTIONS.map((option) => (
          <ContextMenuItem key={option.labelKey} onClick={() => run(option)}>
            {t(option.labelKey)}
          </ContextMenuItem>
        ))}
      </ContextMenuSubContent>
    </ContextMenuSub>
  );
}
