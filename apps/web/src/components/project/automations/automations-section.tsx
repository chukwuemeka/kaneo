import { History } from "lucide-react";
import { useCallback, useRef, useState } from "react";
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
import { focusTargetAfterDelete } from "./list/focus-after-delete";
import { AUTOMATION_KINDS } from "@/components/automation/model/catalog";
import type { AutomationDraft } from "@/components/automation/model/automation-draft";
import { AutomationScopeContext } from "@/components/automation/references/automation-references";
import { RunLogSheet } from "./run-log/run-log-sheet";

type AutomationsSectionProps = {
  projectId: string;
  // Opens the run log on mount: "all", or one automation's id.
  initialRunLog?: string;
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
export function AutomationsSection({
  projectId,
  initialRunLog,
}: AutomationsSectionProps) {
  const { t } = useTranslation();
  const { data: workspace } = useActiveWorkspace();
  const workspaceId = workspace?.id ?? "";
  const { data: project } = useGetProject({ id: projectId, workspaceId });
  const automations = useGetAutomations(projectId);
  const { canUpdateProjects } = useWorkspacePermission();
  const canEdit = canUpdateProjects();

  const [tab, setTab] = useState<AutomationKind>("event");
  const [draft, setDraft] = useState<AutomationDraft | null>(null);
  const [draftKey, setDraftKey] = useState(0);
  const [deleting, setDeleting] = useState<Automation | null>(null);
  const [runLogOpen, setRunLogOpen] = useState(!!initialRunLog);
  const [runFilters, setRunFilters] = useState<AutomationRunFilters>(
    initialRunLog && initialRunLog !== "all"
      ? { automationId: initialRunLog }
      : {},
  );

  // Rows the deleted automation sat among, kept for placing focus after.
  const deletingRef = useRef<{ id: string; siblings: Automation[] } | null>(
    null,
  );

  const openDraft = useCallback((next: AutomationDraft) => {
    setDraftKey((key) => key + 1);
    setDraft(next);
  }, []);
  const openRunLog = useCallback((filters: AutomationRunFilters) => {
    setRunFilters(filters);
    setRunLogOpen(true);
  }, []);
  const viewRuns = useCallback(
    (automationId: string) => openRunLog({ automationId }),
    [openRunLog],
  );
  const list = automations.data;
  const startDelete = useCallback(
    (automation: Automation) => {
      deletingRef.current = {
        id: automation.id,
        siblings: (list ?? []).filter((item) => item.kind === automation.kind),
      };
      setDeleting(automation);
    },
    [list],
  );
  // Read when the dialog closes, after `deleting` is already cleared.
  const focusAfterDelete = useCallback(() => {
    const deleted = deletingRef.current;
    return deleted
      ? focusTargetAfterDelete(deleted.id, deleted.siblings)
      : null;
  }, []);

  if (automations.isLoading) {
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

  const items = list ?? [];
  const byKind = (kind: AutomationKind) =>
    items.filter((automation) => automation.kind === kind);

  return (
    <AutomationScopeContext.Provider value={{ projectId, workspaceId }}>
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
                onViewRuns={viewRuns}
                onDelete={startDelete}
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
        automations={items}
        workspaceId={workspaceId}
        projectId={projectId}
        projectSlug={project?.slug ?? ""}
      />
      <AutomationDeleteDialog
        projectId={projectId}
        automation={deleting}
        onClose={() => setDeleting(null)}
        focusAfterDelete={focusAfterDelete}
      />
    </AutomationScopeContext.Provider>
  );
}
