import { isSameYear } from "date-fns";
import { Calendar } from "lucide-react";
import { useTranslation } from "react-i18next";
import TaskDueDatePopover from "@/components/task/task-due-date-popover";
import { cn } from "@/lib/cn";
import { formatDateMedium } from "@/lib/format";
import {
  getRelativeDueDate,
  type RelativeDueDate,
} from "@/lib/relative-due-date";
import { parseTaskDate } from "@/lib/task-schedule";
import type Task from "@/types/task";
import { formatRelativeDueDate } from "./format-relative-due-date";
import { stopCardEvents } from "./stop-card-events";
import { taskChipClass } from "./task-chip-class";

type DueDateChipProps = {
  task: Task;
  isCompleted?: boolean;
};

export function DueDateChip({ task, isCompleted = false }: DueDateChipProps) {
  const { t } = useTranslation();
  const due = parseTaskDate(task.dueDate);
  if (!due) return null;

  const computed = getRelativeDueDate(due);
  const fullDate = formatDateMedium(due);
  // A finished task is never late: show its plain date instead of "overdue".
  const relative: RelativeDueDate =
    isCompleted && computed.kind === "overdue"
      ? { kind: "date", sameYear: isSameYear(due, new Date()) }
      : computed;
  const overdue = relative.kind === "overdue";

  return (
    <TaskDueDatePopover task={task}>
      <button
        type="button"
        title={t("tasks:due.fullDate", { date: fullDate })}
        className={cn(taskChipClass, overdue && "font-medium text-due-overdue")}
        {...stopCardEvents}
      >
        <Calendar className={cn(!overdue && "text-chip-icon")} />
        {isCompleted && relative.kind === "overdue"
          ? fullDate
          : formatRelativeDueDate(relative, due, t)}
      </button>
    </TaskDueDatePopover>
  );
}
