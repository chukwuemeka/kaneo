import { asc, eq, inArray } from "drizzle-orm";
import db from "../../database";
import {
  projectTable,
  taskReminderSentTable,
  taskTable,
} from "../../database/schema";
import { eventContext, publishEvent } from "../../events";
import { publishTaskMutation } from "../../task/controllers/task-mutation-effects";
import type { AutomationStepResult } from "../run-status";
import { recordRun } from "../run/record-run";
import type { RunSummary } from "../run";
import type { RunnableAutomation, TaskRow } from "../run/types";
import {
  publishReordered,
  type Reordered,
  sortColumnsInTransaction,
} from "../sort/sort-columns";

type Field = "priority" | "userId" | "dueDate";
type State = Pick<
  TaskRow,
  "id" | "projectId" | "title" | "status" | "priority" | "userId" | "dueDate"
>;

/**
 * Applies a batchable board run (see `isBatchable`) in one transaction: one
 * bulk write per step over the matching tasks. After commit, each changed
 * task publishes its usual events for activity and notifications, but the
 * WebSocket gets one project refresh instead of a message per task.
 */
export async function runBoardBatch(
  automation: RunnableAutomation,
  taskIds: readonly string[],
  userId: string,
): Promise<RunSummary> {
  try {
    return await applyBatch(automation, taskIds, userId);
  } catch (caught) {
    const error = caught instanceof Error ? caught.message : "Run failed";
    console.error("Board automation run failed:", caught);
    const runId = await recordRun({
      automationId: automation.id,
      taskId: null,
      triggeredByUserId: userId,
      triggerEvent: null,
      taskCount: 0,
      status: "failed",
      stepResults: [],
      error,
    });
    return { runId, status: "failed", taskCount: 0, stepResults: [], error };
  }
}

async function applyBatch(
  automation: RunnableAutomation,
  taskIds: readonly string[],
  userId: string,
): Promise<RunSummary> {
  const { before, after, changed, reordered, stepResults, workspaceId } =
    await db.transaction(async (tx) => {
      // Project row first, then tasks: the same order as reorder-tasks and
      // sortColumnsInTransaction, so concurrent writers cannot deadlock.
      const [project] = await tx
        .select({ workspaceId: projectTable.workspaceId })
        .from(projectTable)
        .where(eq(projectTable.id, automation.projectId))
        .for("update");
      if (!project) throw new Error("Project not found");
      const locked = await tx
        .select({
          id: taskTable.id,
          projectId: taskTable.projectId,
          title: taskTable.title,
          status: taskTable.status,
          priority: taskTable.priority,
          userId: taskTable.userId,
          dueDate: taskTable.dueDate,
        })
        .from(taskTable)
        .where(inArray(taskTable.id, [...taskIds]))
        .orderBy(asc(taskTable.id))
        .for("update");
      // A task moved to another project since matching drops out.
      const tasks = locked.filter((t) => t.projectId === automation.projectId);
      const before = new Map(tasks.map((t) => [t.id, { ...t }]));
      const after = new Map(tasks.map((t) => [t.id, { ...t }]));
      const changed = new Map<string, Set<Field>>();
      const mark = (ids: string[], field: Field) => {
        for (const id of ids)
          changed.set(id, (changed.get(id) ?? new Set()).add(field));
      };
      const reordered: Reordered[] = [];
      const stepResults: AutomationStepResult[] = [];

      for (const [index, action] of automation.actions.entries()) {
        let count = 0;
        const current = [...after.values()];
        switch (action.type) {
          case "set_priority": {
            const ids = current
              .filter((t) => t.priority !== action.priority)
              .map((t) => t.id);
            if (ids.length)
              await tx
                .update(taskTable)
                .set({ priority: action.priority })
                .where(inArray(taskTable.id, ids));
            for (const id of ids) after.get(id)!.priority = action.priority;
            mark(ids, "priority");
            count = ids.length;
            break;
          }
          case "unassign": {
            const ids = current.filter((t) => t.userId).map((t) => t.id);
            if (ids.length)
              await tx
                .update(taskTable)
                .set({ userId: null })
                .where(inArray(taskTable.id, ids));
            for (const id of ids) after.get(id)!.userId = null;
            mark(ids, "userId");
            count = ids.length;
            break;
          }
          case "clear_due_date": {
            const ids = current.filter((t) => t.dueDate).map((t) => t.id);
            if (ids.length) {
              await tx
                .delete(taskReminderSentTable)
                .where(inArray(taskReminderSentTable.taskId, ids));
              await tx
                .update(taskTable)
                .set({ dueDate: null })
                .where(inArray(taskTable.id, ids));
            }
            for (const id of ids) after.get(id)!.dueDate = null;
            mark(ids, "dueDate");
            count = ids.length;
            break;
          }
          case "sort_column": {
            const moved = await sortColumnsInTransaction(tx, {
              projectId: automation.projectId,
              columnId: action.columnId,
              by: action.by,
              direction: action.direction,
              fieldId: action.fieldId,
            });
            reordered.push(...moved);
            count = moved.length;
            break;
          }
          default:
            throw new Error(`${action.type} cannot run as a batch`);
        }
        stepResults.push(
          count > 0
            ? { index, type: action.type, status: "succeeded" }
            : {
                index,
                type: action.type,
                status: "skipped",
                error: "Nothing to change",
              },
        );
      }
      return {
        before,
        after,
        changed,
        reordered,
        stepResults,
        workspaceId: project.workspaceId,
      };
    });

  const store = {
    initiatorId: `automation:${automation.id}`,
    automation: {
      id: automation.id,
      name: automation.name,
      kind: automation.kind,
      chain: [automation.id],
    },
    batchBroadcast: true,
  };
  await eventContext.run(store, async () => {
    for (const [id, fields] of changed) {
      const prior: State | undefined = before.get(id);
      const next: State | undefined = after.get(id);
      if (!prior || !next) continue;
      await publishTaskMutation(prior, next, userId, {
        workspaceId,
        fields: [...fields],
        skipRelationRefresh: true,
      });
    }
    // Sorting can touch tasks outside the run, so it keeps its own event.
    await publishReordered(automation.projectId, userId, latest(reordered));
  });
  if (changed.size > 0)
    await publishEvent("tasks.batch_updated", {
      projectId: automation.projectId,
      userId,
      taskIds: [...changed.keys()],
    });

  const runId = await recordRun({
    automationId: automation.id,
    taskId: null,
    triggeredByUserId: userId,
    triggerEvent: null,
    taskCount: before.size,
    status: "succeeded",
    stepResults,
    error: null,
  });
  return {
    runId,
    status: "succeeded",
    taskCount: before.size,
    stepResults,
    error: null,
  };
}

// Two sort steps can move the same task; the client needs only its last spot.
function latest(reordered: Reordered[]): Reordered[] {
  return [...new Map(reordered.map((task) => [task.id, task])).values()];
}
