import { useTranslation } from "react-i18next";
import type { Automation, AutomationKind } from "@/fetchers/automation/types";
import type { AutomationDraft } from "@/components/automation/model/automation-draft";
import { AutomationCreateActions } from "./automation-create-actions";
import { AutomationEmptyState } from "./automation-empty-state";
import { AutomationList } from "./automation-list";

type AutomationTabPanelProps = {
  projectId: string;
  kind: AutomationKind;
  automations: Automation[];
  canEdit: boolean;
  onEdit: (draft: AutomationDraft) => void;
  onViewRuns: (automationId: string) => void;
  onDelete: (automation: Automation) => void;
};

export function AutomationTabPanel({
  projectId,
  kind,
  automations,
  canEdit,
  onEdit,
  onViewRuns,
  onDelete,
}: AutomationTabPanelProps) {
  const { t } = useTranslation();

  if (automations.length === 0) {
    return (
      <AutomationEmptyState kind={kind} canEdit={canEdit} onCreate={onEdit} />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {kind === "event" ? (
        <p className="text-muted-foreground text-xs">
          {t("settings:automations.orderHint")}
        </p>
      ) : null}
      <div className="rounded-lg border">
        <AutomationList
          projectId={projectId}
          automations={automations}
          canEdit={canEdit}
          onEdit={onEdit}
          onViewRuns={onViewRuns}
          onDelete={onDelete}
        />
      </div>
      {canEdit ? (
        <AutomationCreateActions kind={kind} onCreate={onEdit} />
      ) : null}
    </div>
  );
}
