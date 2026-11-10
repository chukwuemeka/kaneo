import { and, eq, inArray } from "drizzle-orm";
import db from "../../database";
import { projectTable, taskTable, userTable } from "../../database/schema";
import { currentAutomationChain, eventContext } from "../../events";
import { evaluateConditions } from "../evaluate-conditions";
import type { AutomationRunStatus, AutomationStepResult } from "../run-status";
import { firstDeniedAction } from "./denied-action";
import { executorFor } from "./executors";
import { loadConditionTask } from "./load-condition-task";
import { loopStopReason } from "./loop-guard";
import { memberPermissionChecker } from "./member-permissions";
import { recordRun } from "./record-run";
import { stepErrorMessage } from "./step-error-message";
import { taskVariables } from "./task-variables";
import type {
  AutomationActor,
  ExecutorContext,
  RunnableAutomation,
  TaskRow,
} from "./types";

// Board runs stay synchronous, so they are capped.
export const MAX_BOARD_RUN_TASKS = 500;

export type RunAutomationInput = (
  | { task: { id: string }; taskIds?: never }
  | { taskIds: readonly string[]; task?: never }
) & {
  actor: AutomationActor;
  // What started the run, such as "task.status_changed"; omit for buttons.
  trigger?: { event?: string | null };
  now?: Date;
};

export type RunSummary = {
  // Null when nothing was logged: event and due rules that matched no task.
  runId: string | null;
  status: AutomationRunStatus;
  taskCount: number;
  stepResults: AutomationStepResult[];
  error: string | null;
};

const NO_PERMISSION =
  "You don't have permission to run every step of this automation";

/**
 * Runs an automation's actions, in order, on one task or a set of board
 * tasks. Each step goes through the same controllers as a member's change,
 * so events, activity and integrations behave the same. The first failing
 * step stops the run. Every logged outcome is written to `automation_run`.
 */
export async function runAutomation(
  automation: RunnableAutomation,
  input: RunAutomationInput,
): Promise<RunSummary> {
  const now = input.now ?? new Date();
  const isBoard = input.taskIds !== undefined;
  const requestedIds = isBoard ? [...new Set(input.taskIds)] : [input.task.id];
  const { actor } = input;
  const triggeredByUserId =
    actor.kind === "member" ? actor.userId : actor.triggeredByUserId;
  const chain = currentAutomationChain();

  const finish = async (
    status: AutomationRunStatus,
    stepResults: AutomationStepResult[],
    error: string | null,
    taskCount: number,
  ): Promise<RunSummary> => {
    const runId = await recordRun({
      automationId: automation.id,
      taskId: isBoard ? null : (requestedIds[0] ?? null),
      triggeredByUserId,
      triggerEvent: input.trigger?.event ?? null,
      taskCount: isBoard ? taskCount : null,
      status,
      stepResults,
      error,
    });
    return { runId, status, taskCount, stepResults, error };
  };

  const loopReason = loopStopReason(chain, automation.id);
  if (loopReason) return finish("loop_stopped", [], loopReason, 0);

  if (requestedIds.length > MAX_BOARD_RUN_TASKS)
    return finish(
      "failed",
      [],
      `Board runs are limited to ${MAX_BOARD_RUN_TASKS} tasks`,
      0,
    );

  const project = await db.query.projectTable.findFirst({
    columns: { workspaceId: true },
    where: eq(projectTable.id, automation.projectId),
  });
  if (!project) return finish("failed", [], "Project not found", 0);
  const { workspaceId } = project;

  const actingUserId =
    actor.kind === "member"
      ? actor.userId
      : (actor.triggeredByUserId ?? automation.createdBy);
  if (!actingUserId)
    return finish("failed", [], "There is no member to run this as", 0);

  if (actor.kind === "member") {
    const can = await memberPermissionChecker(
      workspaceId,
      actor.userId,
      actor.apiKeyPermissions,
    );
    const denied = firstDeniedAction(automation.actions, can);
    if (denied !== -1) {
      const type = automation.actions[denied]?.type ?? "unknown";
      return finish(
        "failed",
        [{ index: denied, type, status: "failed", error: NO_PERMISSION }],
        NO_PERMISSION,
        0,
      );
    }
  }

  // Only tasks in the rule's own project, so ids from elsewhere do nothing.
  const tasks =
    requestedIds.length === 0
      ? []
      : await db
          .select()
          .from(taskTable)
          .where(
            and(
              inArray(taskTable.id, requestedIds),
              eq(taskTable.projectId, automation.projectId),
            ),
          );
  if (!isBoard && tasks.length === 0)
    return finish("failed", [], "Task not found", 0);

  const matching: TaskRow[] = [];
  for (const task of tasks) {
    const subject = await loadConditionTask(task, workspaceId);
    const matches = evaluateConditions(subject, automation.conditions, {
      now,
      triggeredByUserId,
      triggeredByAutomation: chain.length > 0,
    });
    if (matches) matching.push(task);
  }

  if (matching.length === 0) {
    // Only buttons log a non-match, so the clicker can see why nothing ran.
    const manual =
      automation.kind === "manual_card" || automation.kind === "manual_board";
    if (manual)
      return finish("skipped", [], "No task matched the conditions", 0);
    return {
      runId: null,
      status: "skipped",
      taskCount: 0,
      stepResults: [],
      error: null,
    };
  }

  const actorUser = triggeredByUserId
    ? await db.query.userTable.findFirst({
        columns: { name: true },
        where: eq(userTable.id, triggeredByUserId),
      })
    : undefined;
  const actorName = actorUser?.name ?? automation.name;
  const runnerUserId = actor.kind === "member" ? actor.userId : null;

  const store = {
    // Not the clicker's window id: their client applied none of these
    // changes, so it must receive the live updates too.
    initiatorId: `automation:${automation.id}`,
    automation: {
      id: automation.id,
      name: automation.name,
      chain: [...chain, automation.id],
    },
  };

  const stepResults: AutomationStepResult[] = [];
  const failure = await eventContext.run(store, async () => {
    for (const initial of matching) {
      let task = initial;
      for (const [index, action] of automation.actions.entries()) {
        const step = {
          index,
          type: action.type,
          ...(isBoard ? { taskId: task.id } : {}),
        };
        const executor = executorFor(action);
        if (!executor) {
          const error = `${action.type} is not supported yet`;
          stepResults.push({ ...step, status: "failed", error });
          return error;
        }
        const context: ExecutorContext = {
          task,
          automation,
          workspaceId,
          actingUserId,
          runnerUserId,
          now,
          vars: taskVariables(task, workspaceId, actorName),
        };
        try {
          const result = await executor.execute(action, context);
          stepResults.push(
            result.status === "skipped"
              ? { ...step, status: "skipped", error: result.reason }
              : { ...step, status: "succeeded" },
          );
        } catch (caught) {
          const error = stepErrorMessage(caught);
          stepResults.push({ ...step, status: "failed", error });
          return error;
        }
        // The next step sees this step's change.
        const [fresh] = await db
          .select()
          .from(taskTable)
          .where(eq(taskTable.id, task.id));
        if (!fresh) return "The task was deleted during the run";
        task = fresh;
      }
    }
    return null;
  });

  return finish(
    failure ? "failed" : "succeeded",
    stepResults,
    failure,
    matching.length,
  );
}
