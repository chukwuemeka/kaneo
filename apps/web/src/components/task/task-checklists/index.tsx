import { useState } from "react";
import { useTranslation } from "react-i18next";
import { SectionAddButton } from "@/components/task/sections/section-add-button";
import { SectionHeader } from "@/components/task/sections/section-header";
import createChecklist from "@/fetchers/checklist/create-checklist";
import reorderChecklists from "@/fetchers/checklist/reorder-checklists";
import { reorderChecklistsPatch } from "@/hooks/mutations/checklist/checklist-patches";
import useChecklistMutation from "@/hooks/mutations/checklist/use-checklist-mutation";
import useChecklists from "@/hooks/queries/checklist/use-checklists";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { ChecklistBlock } from "./checklist-block";
import { InlineTitleInput } from "./inline-title-input";
import { moveId } from "./move-id";

type TaskChecklistsProps = { taskId: string };

export default function TaskChecklists({ taskId }: TaskChecklistsProps) {
  const { t } = useTranslation();
  const { canUpdateTasks } = useWorkspacePermission();
  const canEdit = canUpdateTasks();
  const { data: checklists = [], isError, isPending } = useChecklists(taskId);
  const [isCreating, setIsCreating] = useState(false);
  const create = useChecklistMutation(createChecklist);
  const reorder = useChecklistMutation(
    reorderChecklists,
    reorderChecklistsPatch,
  );

  // Render nothing while loading, so an empty header never flashes.
  if (isPending && !isError) return null;

  // Viewers see nothing until a checklist exists; editors get the add button.
  if (checklists.length === 0 && !canEdit && !isError) return null;

  const checklistIds = checklists.map((checklist) => checklist.id);

  return (
    <section
      className="flex flex-col gap-3"
      aria-label={t("tasks:checklists.title")}
    >
      <SectionHeader
        title={t("tasks:checklists.title")}
        action={
          canEdit && (
            <SectionAddButton
              aria-label={t("tasks:checklists.add")}
              title={t("tasks:checklists.add")}
              onClick={() => setIsCreating(true)}
            />
          )
        }
      />
      {isError && (
        <p className="px-2 text-destructive text-xs">
          {t("tasks:checklists.loadError")}
        </p>
      )}
      {checklists.map((checklist, index) => (
        <ChecklistBlock
          key={checklist.id}
          taskId={taskId}
          checklist={checklist}
          canEdit={canEdit}
          canMoveUp={index > 0}
          canMoveDown={index < checklists.length - 1}
          onMove={(direction) => {
            const next = moveId(checklistIds, checklist.id, direction);
            if (next) reorder.mutate({ taskId, checklistIds: next });
          }}
        />
      ))}
      {isCreating && (
        <div className="px-2">
          <InlineTitleInput
            placeholder={t("tasks:checklists.titlePlaceholder")}
            ariaLabel={t("tasks:checklists.add")}
            maxLength={200}
            onSave={(title) => {
              create.mutate({ taskId, title });
              setIsCreating(false);
            }}
            onCancel={() => setIsCreating(false)}
          />
        </div>
      )}
    </section>
  );
}
