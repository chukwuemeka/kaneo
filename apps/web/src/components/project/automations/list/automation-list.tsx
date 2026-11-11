import { useCallback, useId, useRef, useState } from "react";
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
  const [dragId, setDragId] = useState<string | null>(null);
  const dragRef = useRef<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const { mutate: reorder } = useReorderAutomations(projectId);
  const { mutate: setEnabled } = useSetAutomationEnabled(projectId);

  const move = useCallback(
    (from: number, to: number) => {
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
    },
    [automations, reorder, t],
  );

  const indexOf = useCallback(
    (id: string) => automations.findIndex((item) => item.id === id),
    [automations],
  );

  const handleMove = useCallback(
    (automation: Automation, direction: -1 | 1) => {
      const index = indexOf(automation.id);
      move(index, index + direction);
    },
    [indexOf, move],
  );

  const handleDragStart = useCallback((automation: Automation) => {
    dragRef.current = automation.id;
    setDragId(automation.id);
  }, []);

  const handleDrop = useCallback(
    (target: Automation) => {
      if (dragRef.current) move(indexOf(dragRef.current), indexOf(target.id));
      dragRef.current = null;
      setDragId(null);
    },
    [indexOf, move],
  );

  const handleToggle = useCallback(
    (automation: Automation, enabled: boolean) =>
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
      ),
    [setEnabled, t],
  );

  const handleEdit = useCallback(
    (automation: Automation) => onEdit(draftFromAutomation(automation)),
    [onEdit],
  );

  const handleDuplicate = useCallback(
    (automation: Automation) =>
      onEdit({
        ...draftFromAutomation(automation),
        id: undefined,
        name: t(`${NS}.row.duplicateName`, { name: automation.name }),
      }),
    [onEdit, t],
  );

  const handleViewRuns = useCallback(
    (automation: Automation) => onViewRuns(automation.id),
    [onViewRuns],
  );

  return (
    <>
      <p id={hintId} className="sr-only">
        {t(`${NS}.row.reorderHint`)}
      </p>
      <ul className="divide-y divide-border/70">
        {automations.map((automation) => (
          <AutomationRow
            key={automation.id}
            automation={automation}
            canEdit={canEdit}
            hintId={hintId}
            dragging={dragId === automation.id}
            onMove={handleMove}
            onDragStart={handleDragStart}
            onDrop={handleDrop}
            onToggle={handleToggle}
            onEdit={handleEdit}
            onDuplicate={handleDuplicate}
            onViewRuns={handleViewRuns}
            onDelete={onDelete}
          />
        ))}
      </ul>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </>
  );
}
