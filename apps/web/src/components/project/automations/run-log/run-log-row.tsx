import { Link } from "@tanstack/react-router";
import { Check, CircleSlash, RefreshCcw, X } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import type { AutomationRun } from "@/fetchers/automation/types";
import { cn } from "@/lib/cn";
import { formatRelativeTime } from "@/lib/format";
import { ACTION_KEYS } from "@/components/automation/model/label-keys";
import { runSummary } from "./run-summary";

type RunLogRowProps = {
  run: AutomationRun;
  workspaceId: string;
  projectId: string;
  projectSlug: string;
};

const NS = "settings:automations.runLog";

const STATUS_ICONS = {
  succeeded: { icon: Check, className: "text-emerald-600" },
  failed: { icon: X, className: "text-destructive-foreground" },
  loop_stopped: { icon: RefreshCcw, className: "text-amber-600" },
  skipped: { icon: CircleSlash, className: "text-muted-foreground" },
} as const;

export function RunLogRow({
  run,
  workspaceId,
  projectId,
  projectSlug,
}: RunLogRowProps) {
  const { t, i18n } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const stepsId = useId();
  const status = STATUS_ICONS[run.status];
  const Icon = status.icon;
  const summary = runSummary(run, (key, options) => t(key, options) as string);
  const translate = (key: string) => t(key);
  // Board runs repeat step indexes once per task, so number them by place.
  const steps = run.stepResults.map((step, place) => ({
    ...step,
    key: `${run.id}:${place}`,
  }));

  const target =
    run.taskCount && run.taskCount > 1 ? (
      t(`${NS}.taskCount`, { count: run.taskCount })
    ) : run.taskId && run.taskNumber != null ? (
      <Link
        to="/dashboard/workspace/$workspaceId/project/$projectId/task/$taskId"
        params={{ workspaceId, projectId, taskId: run.taskId }}
        className="hover:text-foreground hover:underline"
      >
        {`${projectSlug}-${run.taskNumber}`}
      </Link>
    ) : run.taskId ? (
      t(`${NS}.hiddenTask`)
    ) : null;

  return (
    <li className="flex flex-col gap-1 py-2.5 text-sm">
      <div className="flex items-center gap-2">
        <Icon
          aria-label={t(`${NS}.status.${run.status}`)}
          className={cn("size-4 shrink-0", status.className)}
        />
        <button
          type="button"
          className="min-w-0 flex-1 truncate rounded text-start font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          aria-expanded={expanded}
          aria-controls={stepsId}
          disabled={run.stepResults.length === 0}
          onClick={() => setExpanded((open) => !open)}
        >
          {run.automationName}
        </button>
        <span className="text-muted-foreground text-xs">{target}</span>
        <span className="text-muted-foreground text-xs">
          {run.triggeredByName
            ? t(`${NS}.byUser`, { name: run.triggeredByName })
            : run.triggerEvent === "task.due_relative"
              ? t(`${NS}.byDueDate`)
              : null}
        </span>
        <time
          dateTime={run.createdAt}
          className="shrink-0 text-muted-foreground text-xs tabular-nums"
        >
          {formatRelativeTime(run.createdAt, i18n.language)}
        </time>
      </div>
      {summary ? (
        <p className="ps-6 text-muted-foreground text-xs">{summary}</p>
      ) : null}
      {expanded ? (
        <ol id={stepsId} className="flex flex-col gap-0.5 ps-6 text-xs">
          {steps.map((step) => (
            <li key={step.key} className="flex gap-2">
              <span className="w-16 shrink-0 text-muted-foreground">
                {t(`${NS}.stepStatus.${step.status}`)}
              </span>
              <span>
                {step.index + 1}.{" "}
                {step.type in ACTION_KEYS
                  ? translate(
                      ACTION_KEYS[step.type as keyof typeof ACTION_KEYS],
                    )
                  : step.type}
                {step.error ? ` — ${step.error}` : ""}
              </span>
            </li>
          ))}
        </ol>
      ) : null}
    </li>
  );
}
