import { and, asc, eq, gt, isNotNull, isNull, lte, ne } from "drizzle-orm";
import { runAutomation } from "../automation/run";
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

// Runs per tick. Leftovers stay in the lookback window for the next tick.
export const AUTOMATION_DUE_BATCH_LIMIT = 200;

type DueAutomation = typeof automationTable.$inferSelect;

async function loadDueAutomations(): Promise<DueAutomation[]> {
  const rows = await db
    .select({ automation: automationTable })
    .from(automationTable)
    .innerJoin(projectTable, eq(projectTable.id, automationTable.projectId))
    .where(
      and(
        eq(automationTable.kind, "due_relative"),
        eq(automationTable.enabled, true),
        workspaceIsActive(projectTable.workspaceId),
      ),
    )
    .orderBy(asc(automationTable.projectId), asc(automationTable.position));
  return rows.map((row) => row.automation);
}

async function loadDueTasks(
  automation: DueAutomation,
  now: Date,
  limit: number,
) {
  if (automation.trigger.kind !== "due_relative") return [];
  const { start, end } = dueTriggerWindow({
    offset: automation.trigger.offset,
    now,
  });
  return db
    .select({ id: taskTable.id, dueDate: taskTable.dueDate })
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
    .orderBy(asc(taskTable.dueDate))
    .limit(limit);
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

/** Fires due-date rules whose offset time has arrived. */
export async function fireAutomationDueTriggers(
  now: Date = new Date(),
): Promise<{ degraded: boolean; fired: number }> {
  let degraded = false;
  let fired = 0;

  let automations: DueAutomation[];
  try {
    automations = await loadDueAutomations();
  } catch (error) {
    console.error("Failed to load due-date automations", error);
    return { degraded: true, fired };
  }

  for (const automation of automations) {
    const budget = AUTOMATION_DUE_BATCH_LIMIT - fired;
    if (budget <= 0) break;
    try {
      const tasks = await loadDueTasks(automation, now, budget);
      for (const task of tasks) {
        if (!task.dueDate) continue;
        try {
          // At most once: a run that throws is not retried, so a broken
          // step can't repeat every tick.
          if (!(await claim(automation.id, task.id, task.dueDate))) continue;
          fired += 1;
          await runAutomation(automation, {
            task: { id: task.id },
            actor: { kind: "system", triggeredByUserId: null },
            trigger: { event: "task.due_relative" },
            now,
          });
        } catch (error) {
          degraded = true;
          console.error("Failed to run due-date automation", {
            automationId: automation.id,
            taskId: task.id,
            error,
          });
        }
      }
    } catch (error) {
      degraded = true;
      console.error("Failed to query tasks for due-date automation", {
        automationId: automation.id,
        error,
      });
    }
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
