import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "@/components/ui/dialog";
import { useDuplicateTask } from "@/hooks/mutations/task/use-duplicate-task";
import { useGetColumns } from "@/hooks/queries/column/use-get-columns";
import useGetProjects from "@/hooks/queries/project/use-get-projects";
import type Task from "@/types/task";
import { CopyTargetSelect } from "./copy-target-select";

type CopyToProjectDialogProps = {
  task: Task;
  workspaceId: string;
  onClose: () => void;
};

export function CopyToProjectDialog({
  task,
  workspaceId,
  onClose,
}: CopyToProjectDialogProps) {
  const { t } = useTranslation();
  const [projectId, setProjectId] = useState(task.projectId);
  const [columnChoice, setColumnChoice] = useState("");
  const { data: projects } = useGetProjects({ workspaceId });
  const { data: columns } = useGetColumns(projectId);
  const { mutate: duplicateTask, isPending } = useDuplicateTask();

  const projectItems = (projects ?? []).map((project) => ({
    value: project.id,
    label: project.name,
  }));
  const columnItems = (columns ?? []).map((column) => ({
    value: column.id,
    label: column.name,
  }));
  const columnId = columnItems.some((item) => item.value === columnChoice)
    ? columnChoice
    : (columnItems[0]?.value ?? "");

  const handleProjectChange = (next: string) => {
    setProjectId(next);
    setColumnChoice("");
  };

  const handleConfirm = () => {
    duplicateTask(
      {
        taskId: task.id,
        destinationProjectId: projectId,
        destinationColumnId: columnId,
        workspaceId,
      },
      { onSuccess: onClose },
    );
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogPopup className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("tasks:copyToProject.title")}</DialogTitle>
          <DialogDescription>
            {t("tasks:copyToProject.description")}
          </DialogDescription>
        </DialogHeader>
        <DialogPanel className="space-y-4">
          <CopyTargetSelect
            label={t("tasks:copyToProject.project")}
            value={projectId}
            items={projectItems}
            onValueChange={handleProjectChange}
          />
          <CopyTargetSelect
            label={t("tasks:copyToProject.column")}
            value={columnId}
            items={columnItems}
            onValueChange={setColumnChoice}
          />
        </DialogPanel>
        <DialogFooter>
          <DialogClose render={<Button variant="ghost" />}>
            {t("common:actions.cancel")}
          </DialogClose>
          <Button onClick={handleConfirm} disabled={isPending || !columnId}>
            {t("tasks:copyToProject.confirm")}
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
