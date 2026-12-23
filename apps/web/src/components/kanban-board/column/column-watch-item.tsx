import { Eye, EyeOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ContextMenuItem } from "@/components/ui/context-menu";
import { useSetColumnWatch } from "@/hooks/mutations/column/use-set-column-watch";

type ColumnWatchItemProps = {
  projectId: string;
  columnId: string;
  watching: boolean;
};

export function ColumnWatchItem({
  projectId,
  columnId,
  watching,
}: ColumnWatchItemProps) {
  const { t } = useTranslation();
  const { mutate } = useSetColumnWatch();

  return (
    <ContextMenuItem
      onClick={() => mutate({ projectId, columnId, watching: !watching })}
    >
      {watching ? (
        <EyeOff className="size-3.5 text-muted-foreground" />
      ) : (
        <Eye className="size-3.5 text-muted-foreground" />
      )}
      {watching ? t("tasks:kanban.watch.stop") : t("tasks:kanban.watch.start")}
    </ContextMenuItem>
  );
}
