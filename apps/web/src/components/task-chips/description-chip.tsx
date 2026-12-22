import { AlignLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import type Task from "@/types/task";
import { taskChipClass } from "./task-chip-class";

type DescriptionChipProps = {
  task: Pick<Task, "description" | "descriptionDeferred">;
  className?: string;
};

export function DescriptionChip({ task, className }: DescriptionChipProps) {
  const { t } = useTranslation();
  // Oversized descriptions arrive as null with descriptionDeferred set.
  if (!task.descriptionDeferred && !task.description?.trim()) return null;

  const label = t("tasks:hasDescription");

  return (
    <span
      title={label}
      className={cn(
        taskChipClass,
        "cursor-default hover:border-chip-border hover:bg-transparent",
        className,
      )}
    >
      <AlignLeft aria-hidden="true" className="text-chip-icon" />
      <span className="sr-only">{label}</span>
    </span>
  );
}
