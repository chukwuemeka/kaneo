import { Eye } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSetColumnWatch } from "@/hooks/mutations/column/use-set-column-watch";

type ColumnWatchIndicatorProps = {
  projectId: string;
  columnId: string;
};

export function ColumnWatchIndicator({
  projectId,
  columnId,
}: ColumnWatchIndicatorProps) {
  const { t } = useTranslation();
  const { mutate } = useSetColumnWatch();
  const label = t("tasks:kanban.watch.watching");

  return (
    <button
      type="button"
      onClick={() => mutate({ projectId, columnId, watching: false })}
      className="flex size-6 cursor-pointer items-center justify-center rounded-md text-chip-icon transition-colors hover:bg-chip-hover hover:text-board-title"
      title={label}
      aria-label={label}
    >
      <Eye className="size-3.5" />
    </button>
  );
}
