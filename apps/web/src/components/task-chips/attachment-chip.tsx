import { Paperclip } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import type Task from "@/types/task";
import { taskChipClass } from "./task-chip-class";

type AttachmentChipProps = {
  task: Pick<Task, "attachmentCount">;
  className?: string;
};

export function AttachmentChip({ task, className }: AttachmentChipProps) {
  const { t } = useTranslation();
  const count = task.attachmentCount ?? 0;
  if (count <= 0) return null;

  const label = t("tasks:attachmentCount", { count });

  return (
    <span
      title={label}
      className={cn(
        taskChipClass,
        "cursor-default tabular-nums hover:border-chip-border hover:bg-transparent",
        className,
      )}
    >
      <Paperclip aria-hidden="true" className="text-chip-icon" />
      <span className="sr-only">{label}</span>
      <span aria-hidden="true">{count}</span>
    </span>
  );
}
