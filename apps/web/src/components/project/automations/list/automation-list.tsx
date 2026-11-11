import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/components/project/error-message";
import type { Automation } from "@/fetchers/automation/types";
import { useReorderAutomations } from "@/hooks/mutations/automation/use-reorder-automations";
import { useSetAutomationEnabled } from "@/hooks/mutations/automation/use-set-automation-enabled";
import { toast } from "@/lib/toast";
import {
  type AutomationDraft,
  draftFromAutomation,
} from "@/components/automation/model/automation-draft";
import { reorderPositions } from "@/components/automation/model/reorder-positions";
import { AutomationRow } from "./automation-row";

type AutomationListProps = {
  projectId: string;
  automations: Automation[];
  canEdit: boolean;
  onEdit: (draft: AutomationDraft) => void;
  onViewRuns: (automationId: string) => void;
  onDelete: (automation: Automation) => void;
};

const NS = "settings:automations";

export function AutomationList({
  projectId,
  automations,
  canEdit,
  onEdit,
  onViewRuns,
  onDelete,
}: AutomationListProps) {
  const { t } = useTranslation();
  const hintId = useId();
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const { mutate: reorder } = useReorderAutomations(projectId);
  const { mutate: setEnabled } = useSetAutomationEnabled(projectId);

  const move = (from: number, to: number) => {
    const positions = reorderPositions(automations, from, to);
    const automation = automations[from];
    if (!positions || !automation) return;
    reorder(positions, {
      onError: (error) =>
        toast.error(errorMessage(error, t(`${NS}.toast.error`))),
    });
    setAnnouncement(
      t(`${NS}.row.moved`, { name: automation.name, position: to + 1 }),
    );
  };

  const toggle = (automation: Automation, enabled: boolean) =>
    setEnabled(
      { id: automation.id, enabled },
      {
        onSuccess: () =>
          toast.success(
            t(enabled ? `${NS}.toast.enabled` : `${NS}.toast.disabled`, {
              name: automation.name,
            }),
          ),
        onError: (error) =>
          toast.error(errorMessage(error, t(`${NS}.toast.error`))),
      },
    );

  return (
    <>
      <p id={hintId} className="sr-only">
        {t(`${NS}.row.reorderHint`)}
      </p>
      <ul className="divide-y divide-border/70">
        {automations.map((automation, index) => (
          <AutomationRow
            key={automation.id}
            automation={automation}
            canEdit={canEdit}
            hintId={hintId}
            dragging={dragIndex === index}
            onMove={(direction) => move(index, index + direction)}
            onDragStart={() => setDragIndex(index)}
            onDrop={() => {
              if (dragIndex !== null) move(dragIndex, index);
              setDragIndex(null);
            }}
            onToggle={(enabled) => toggle(automation, enabled)}
            onEdit={() => onEdit(draftFromAutomation(automation))}
            onDuplicate={() =>
              onEdit({
                ...draftFromAutomation(automation),
                id: undefined,
                name: t(`${NS}.row.duplicateName`, { name: automation.name }),
              })
            }
            onViewRuns={() => onViewRuns(automation.id)}
            onDelete={() => onDelete(automation)}
          />
        ))}
      </ul>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </>
  );
}
