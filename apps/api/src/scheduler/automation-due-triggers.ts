import { and, asc, eq, gt, isNotNull, isNull, lte, ne } from "drizzle-orm";
import { evaluateConditions } from "../automation/evaluate-conditions";
import { runAutomation } from "../automation/run";
import { loadConditionTask } from "../automation/run/load-condition-task";
import type { TaskRow } from "../automation/run/types";
import db from "../database";
import {
  automationDueFiredTable,
  automationTable,
  projectTable,
  taskTable,
} from "../database/schema";
import { workspaceIsActive } from "../workspace/archive/active-workspace-sql";
import { dueTriggerWindow } from "./automation-due/due-trigger-window";
import { withJobLease } from "./leader-lock";

export const AUTOMATION_DUE_TRIGGERS_LEASE = "automation-due-triggers";

// Runs (rules that executed actions) per tick. Leftovers stay in the
// lookback window and carry over to the next tick.
export const AUTOMATION_DUE_BATCH_LIMIT = 200;
// Tasks each rule checks per round, so one busy project can't starve others.
export const AUTOMATION_DUE_ROUND_SIZE = 20;
// Tasks whose conditions don't match are checked again on later ticks, so
// they are cheap but not free.
const CHECK_LIMIT = AUTOMATION_DUE_BATCH_LIMIT * 5;

type DueAutomation = typeof automationTable.$inferSelect & {
  workspaceId: string;
};

async function loadDueAutomations(): Promise<DueAutomation[]> {
  const rows = await db
    .select({
      automation: automationTable,
      workspaceId: projectTable.workspaceId,
    })
    .from(automationTable)
    .innerJoin(projectTable, eq(projectTable.id, automationTable.projectId))
    .where(
      and(
        eq(automationTable.kind, "due_relative"),
        eq(automationTable.enabled, true),
        isNull(projectTable.archivedAt),
        workspaceIsActive(projectTable.workspaceId),
      ),
    )
    .orderBy(asc(automationTable.projectId), asc(automationTable.position));
  return rows.map((row) => ({
    ...row.automation,
    workspaceId: row.workspaceId,
  }));
}

async function loadDueTasks(
  automation: DueAutomation,
  now: Date,
  skip: number,
): Promise<TaskRow[]> {
  if (automation.trigger.kind !== "due_relative") return [];
  // Any save (create, edit, enable) arms the rule from then on, so it never
  // bursts through fire times that passed before it existed in this form.
  const { start, end } = dueTriggerWindow({
    offset: automation.trigger.offset,
    now,
    armedAt: automation.updatedAt,
  });
  if (start.getTime() >= end.getTime()) return [];
  const rows = await db
    .select({ task: taskTable })
    .from(taskTable)
    .leftJoin(
      automationDueFiredTable,
      and(
        eq(automationDueFiredTable.automationId, automation.id),
        eq(automationDueFiredTable.taskId, taskTable.id),
        eq(automationDueFiredTable.dueDateValue, taskTable.dueDate),
      ),
    )
    .where(
      and(
        eq(taskTable.projectId, automation.projectId),
        isNotNull(taskTable.dueDate),
        gt(taskTable.dueDate, start),
        lte(taskTable.dueDate, end),
        ne(taskTable.status, "archived"),
        isNull(automationDueFiredTable.id),
      ),
    )
    .orderBy(asc(taskTable.dueDate), asc(taskTable.id))
    .offset(skip)
    .limit(AUTOMATION_DUE_ROUND_SIZE);
  return rows.map((row) => row.task);
}

// Claims the (rule, task, due date) slot. The unique key makes this the
// guard against overlapping ticks and restarts; a new due date re-arms it.
async function claim(automationId: string, taskId: string, dueDate: Date) {
  const [claimed] = await db
    .insert(automationDueFiredTable)
    .values({ automationId, taskId, dueDateValue: dueDate })
    .onConflictDoNothing({
      target: [
        automationDueFiredTable.automationId,
        automationDueFiredTable.taskId,
        automationDueFiredTable.dueDateValue,
      ],
    })
    .returning({ id: automationDueFiredTable.id });
  return Boolean(claimed);
}

async function matchesNow(automation: DueAutomation, task: TaskRow, now: Date) {
  const subject = await loadConditionTask(task, automation.workspaceId);
  return evaluateConditions(subject, automation.conditions, {
    now,
    triggeredByUserId: null,
    triggeredByAutomation: false,
  });
}

/** Fires due-date rules whose offset time has arrived. */
export async function fireAutomationDueTriggers(
  now: Date = new Date(),
): Promise<{ degraded: boolean; fired: number }> {
  let degraded = false;
  let fired = 0;
  let checks = 0;

  let pending: DueAutomation[];
  try {
    pending = await loadDueAutomations();
  } catch (error) {
    console.error("Failed to load due-date automations", error);
    return { degraded: true, fired };
  }
  // Unclaimed tasks stay in the query, so each rule pages past the ones it
  // passed over this tick.
  const skipped = new Map<string, number>();

  const hasBudget = () =>
    fired < AUTOMATION_DUE_BATCH_LIMIT && checks < CHECK_LIMIT;

  // Round-robin: each rule takes up to a round's worth of tasks in turn.
  while (pending.length > 0 && hasBudget()) {
    const next: DueAutomation[] = [];
    for (const automation of pending) {
      if (!hasBudget()) {
        next.push(automation);
        continue;
      }
      try {
        const tasks = await loadDueTasks(
          automation,
          now,
          skipped.get(automation.id) ?? 0,
        );
        let processed = 0;
        for (const task of tasks) {
          if (!hasBudget()) break;
          processed += 1;
          checks += 1;
          let ran = false;
          try {
            // Only matching tasks are claimed, so one that starts matching
            // later in the window still fires. At most once: the claim
            // commits before the run, so a crash or a throw mid-run is not
            // retried rather than repeating steps.
            if (
              task.dueDate &&
              (await matchesNow(automation, task, now)) &&
              (await claim(automation.id, task.id, task.dueDate))
            ) {
              ran = true;
              const summary = await runAutomation(automation, {
                task: { id: task.id },
                actor: { kind: "system", triggeredByUserId: null },
                trigger: { event: "task.due_relative" },
                now,
              });
              // Changed between the check and the run: nothing executed.
              if (summary.runId !== null) fired += 1;
            }
          } catch (error) {
            degraded = true;
            console.error("Failed to run due-date automation", {
              automationId: automation.id,
              taskId: task.id,
              error,
            });
          }
          if (!ran)
            skipped.set(automation.id, (skipped.get(automation.id) ?? 0) + 1);
        }
        const mayHaveMore =
          tasks.length === AUTOMATION_DUE_ROUND_SIZE ||
          processed < tasks.length;
        if (mayHaveMore) next.push(automation);
      } catch (error) {
        degraded = true;
        console.error("Failed to query tasks for due-date automation", {
          automationId: automation.id,
          error,
        });
      }
    }
    pending = next;
  }

  if (pending.length > 0) {
    degraded = true;
    console.warn("Due-date automation budget ran out; the rest carry over", {
      fired,
      checks,
      automationsWithBacklog: pending.length,
    });
  }

  return { degraded, fired };
}

/** Cron entry point: one instance at a time; the ledger still guards overlap. */
export function checkAutomationDueTriggers() {
  return withJobLease(
    AUTOMATION_DUE_TRIGGERS_LEASE,
    () => fireAutomationDueTriggers(),
    () => ({ degraded: false, fired: 0 }),
  );
}
