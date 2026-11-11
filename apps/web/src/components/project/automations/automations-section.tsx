import { History } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@/components/ui/tabs";
import type { AutomationRunFilters } from "@/fetchers/automation/get-automation-runs";
import type { Automation, AutomationKind } from "@/fetchers/automation/types";
import { useGetAutomations } from "@/hooks/queries/automation/use-get-automations";
import useGetProject from "@/hooks/queries/project/use-get-project";
import useActiveWorkspace from "@/hooks/queries/workspace/use-active-workspace";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { AutomationsSkeleton } from "./automations-skeleton";
import { AutomationBuilderSheet } from "./builder/automation-builder-sheet";
import { AutomationDeleteDialog } from "./list/automation-delete-dialog";
import { AutomationTabPanel } from "./list/automation-tab-panel";
import { AUTOMATION_KINDS } from "./model/catalog";
import type { AutomationDraft } from "./model/automation-draft";
import { AutomationReferencesContext } from "./references/automation-references";
import { useAutomationReferences } from "./references/use-automation-references";
import { RunLogSheet } from "./run-log/run-log-sheet";

type AutomationsSectionProps = {
  projectId: string;
};

const NS = "settings:automations";
const TAB_KEYS = {
  event: "rules",
  manual_card: "cardButtons",
  manual_board: "boardButtons",
  due_relative: "dueDate",
} as const;

// Project settings → Automations: tabs per kind, the builder sheet, the
// run log sheet and the delete confirmation.
export function AutomationsSection({ projectId }: AutomationsSectionProps) {
  const { t } = useTranslation();
  const { data: workspace } = useActiveWorkspace();
  const workspaceId = workspace?.id ?? "";
  const { data: project } = useGetProject({ id: projectId, workspaceId });
  const references = useAutomationReferences(projectId, workspaceId);
  const automations = useGetAutomations(projectId);
  const { canUpdateProjects } = useWorkspacePermission();
  const canEdit = canUpdateProjects();

  const [tab, setTab] = useState<AutomationKind>("event");
  const [draft, setDraft] = useState<AutomationDraft | null>(null);
  const [draftKey, setDraftKey] = useState(0);
  const [deleting, setDeleting] = useState<Automation | null>(null);
  const [runLogOpen, setRunLogOpen] = useState(false);
  const [runFilters, setRunFilters] = useState<AutomationRunFilters>({});

  const openDraft = (next: AutomationDraft) => {
    setDraftKey((key) => key + 1);
    setDraft(next);
  };
  const openRunLog = (filters: AutomationRunFilters) => {
    setRunFilters(filters);
    setRunLogOpen(true);
  };

  if (automations.isLoading || references.isLoading) {
    return <AutomationsSkeleton />;
  }

  if (automations.isError) {
    return (
      <div role="alert" className="flex flex-col items-start gap-2 text-sm">
        <p>{t(`${NS}.loadError`)}</p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => automations.refetch()}
        >
          {t(`${NS}.retry`)}
        </Button>
      </div>
    );
  }

  const list = automations.data ?? [];
  const byKind = (kind: AutomationKind) =>
    list.filter((automation) => automation.kind === kind);

  return (
    <AutomationReferencesContext.Provider value={references}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {canEdit ? (
            <span />
          ) : (
            <p className="text-muted-foreground text-sm">
              {t(`${NS}.readOnly`)}
            </p>
          )}
          <Button variant="outline" size="sm" onClick={() => openRunLog({})}>
            <History aria-hidden />
            {t(`${NS}.viewRunLog`)}
          </Button>
        </div>
        <Tabs
          value={tab}
          onValueChange={(value) => setTab(value as AutomationKind)}
        >
          <TabsList aria-label={t(`${NS}.tabs.label`)}>
            {AUTOMATION_KINDS.map((kind) => (
              <TabsTab key={kind} value={kind}>
                {t(`${NS}.tabs.${TAB_KEYS[kind]}`)}
                <span className="text-muted-foreground tabular-nums">
                  {byKind(kind).length}
                </span>
              </TabsTab>
            ))}
          </TabsList>
          {AUTOMATION_KINDS.map((kind) => (
            <TabsPanel key={kind} value={kind} className="pt-3">
              <AutomationTabPanel
                projectId={projectId}
                kind={kind}
                automations={byKind(kind)}
                canEdit={canEdit}
                onEdit={openDraft}
                onViewRuns={(automationId) => openRunLog({ automationId })}
                onDelete={setDeleting}
              />
            </TabsPanel>
          ))}
        </Tabs>
      </div>
      <AutomationBuilderSheet
        projectId={projectId}
        draft={draft}
        draftKey={String(draftKey)}
        onClose={() => setDraft(null)}
      />
      <RunLogSheet
        open={runLogOpen}
        onOpenChange={setRunLogOpen}
        filters={runFilters}
        onFiltersChange={setRunFilters}
        automations={list}
        workspaceId={workspaceId}
        projectId={projectId}
        projectSlug={project?.slug ?? ""}
      />
      <AutomationDeleteDialog
        projectId={projectId}
        automation={deleting}
        onClose={() => setDeleting(null)}
      />
    </AutomationReferencesContext.Provider>
  );
}
