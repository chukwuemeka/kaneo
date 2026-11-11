import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetPanel,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import type { AutomationRunFilters } from "@/fetchers/automation/get-automation-runs";
import type {
  Automation,
  AutomationRunStatus,
} from "@/fetchers/automation/types";
import { useGetAutomationRuns } from "@/hooks/queries/automation/use-get-automation-runs";
import { OptionPicker } from "@/components/automation/pickers/option-picker";
import { RunLogRow } from "./run-log-row";

type RunLogSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  filters: AutomationRunFilters;
  onFiltersChange: (filters: AutomationRunFilters) => void;
  automations: Automation[];
  workspaceId: string;
  projectId: string;
  projectSlug: string;
};

const NS = "settings:automations.runLog";
const STATUSES: AutomationRunStatus[] = [
  "succeeded",
  "failed",
  "skipped",
  "loop_stopped",
];
const ALL = "";

export function RunLogSheet({
  open,
  onOpenChange,
  filters,
  onFiltersChange,
  automations,
  workspaceId,
  projectId,
  projectSlug,
}: RunLogSheetProps) {
  const { t } = useTranslation();
  const runs = useGetAutomationRuns(projectId, filters, { enabled: open });
  const items = runs.data?.pages.flat() ?? [];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full gap-0 sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>{t(`${NS}.title`)}</SheetTitle>
          <SheetDescription>{t(`${NS}.description`)}</SheetDescription>
          <div className="flex flex-wrap gap-2">
            <OptionPicker
              label={t(`${NS}.filterAutomation`)}
              options={[
                { value: ALL, label: t(`${NS}.allAutomations`), pinned: true },
                ...automations.map((automation) => ({
                  value: automation.id,
                  label: automation.name,
                })),
              ]}
              value={[filters.automationId ?? ALL]}
              onChange={([automationId]) =>
                onFiltersChange({
                  ...filters,
                  automationId: automationId || undefined,
                })
              }
            />
            <OptionPicker
              label={t(`${NS}.filterStatus`)}
              options={[
                { value: ALL, label: t(`${NS}.anyStatus`), pinned: true },
                ...STATUSES.map((status) => ({
                  value: status,
                  label: t(`${NS}.status.${status}`),
                })),
              ]}
              value={[filters.status ?? ALL]}
              onChange={([status]) =>
                onFiltersChange({
                  ...filters,
                  status: (status || undefined) as
                    | AutomationRunStatus
                    | undefined,
                })
              }
            />
          </div>
        </SheetHeader>
        <SheetPanel>
          {runs.isLoading ? (
            <div aria-busy="true" className="flex flex-col gap-3">
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-5 w-4/5" />
              <Skeleton className="h-5 w-3/5" />
            </div>
          ) : runs.isError ? (
            <div
              role="alert"
              className="flex flex-col items-start gap-2 text-sm"
            >
              <p>{t(`${NS}.loadError`)}</p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => runs.refetch()}
              >
                {t("settings:automations.retry")}
              </Button>
            </div>
          ) : items.length === 0 ? (
            <p className="text-muted-foreground text-sm">{t(`${NS}.empty`)}</p>
          ) : (
            <ul className="divide-y divide-border/70">
              {items.map((run) => (
                <RunLogRow
                  key={run.id}
                  run={run}
                  workspaceId={workspaceId}
                  projectId={projectId}
                  projectSlug={projectSlug}
                />
              ))}
            </ul>
          )}
        </SheetPanel>
        <SheetFooter className="items-center sm:justify-between">
          <p className="text-muted-foreground text-xs">
            {t(`${NS}.retention`)}
          </p>
          {runs.hasNextPage ? (
            <Button
              variant="outline"
              size="sm"
              loading={runs.isFetchingNextPage}
              onClick={() => runs.fetchNextPage()}
            >
              {t(`${NS}.loadMore`)}
            </Button>
          ) : null}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
