import {
  currentAutomationChain,
  eventContext,
  publishEvent,
} from "../../events";
import { evaluateConditions } from "../evaluate-conditions";
import type { AutomationRunStatus, AutomationStepResult } from "../run-status";
import { firstDeniedAction, firstUnsupportedAction } from "./denied-action";
import { executorFor } from "./executors";
import { loadConditionTasks } from "./load-condition-task";
import { loopStopReason } from "./loop-guard";
import { memberPermissionChecker } from "./member-permissions";
import { recordRun } from "./record-run";
import {
  canActInProject,
  loadProjectTasks,
  loadTemplateLookups,
  loadUserName,
  loadWorkspaceId,
  loadWorkspaceTask,
  reloadTask,
} from "./run-queries";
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
  trigger?: {
    // What started the run, such as "task.status_changed"; omit for buttons.
    event?: string | null;
    // Content of the comment that started the run, for `mentioned` recipients.
    commentContent?: string | null;
    // Automations that led here, from the event payload. Subscribers pass it
    // when the run starts outside the publishing async context.
    automationChain?: readonly string[];
  };
  // Only for "left the project" event rules: the task is already elsewhere.
  taskLeftProject?: true;
  now?: Date;
};

export type RunSummary = {
  // Null when nothing was logged: event and due rules that matched no task.
  runId: string | null;
  status: AutomationRunStatus;
  // Tasks the run processed (started steps on).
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
  const chain = input.trigger?.automationChain ?? currentAutomationChain();

  const finish = async (
    status: AutomationRunStatus,
    stepResults: AutomationStepResult[],
    error: string | null,
    taskCount = 0,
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
  const failAt = (index: number, error: string) =>
    finish(
      "failed",
      [
        {
          index,
          type: automation.actions[index]?.type ?? "unknown",
          status: "failed",
          error,
        },
      ],
      error,
    );

  const loopReason = loopStopReason(chain, automation.id);
  if (loopReason) return finish("loop_stopped", [], loopReason);

  // Nothing may change before we know every step can run.
  const unsupported = firstUnsupportedAction(automation.actions);
  if (unsupported !== -1)
    return failAt(
      unsupported,
      `${automation.actions[unsupported]?.type} is not supported yet`,
    );

  if (requestedIds.length > MAX_BOARD_RUN_TASKS)
    return finish(
      "failed",
      [],
      `Board runs are limited to ${MAX_BOARD_RUN_TASKS} tasks`,
    );

  const workspaceId = await loadWorkspaceId(automation.projectId);
  if (!workspaceId) return finish("failed", [], "Project not found");

  let actingUserId: string;
  if (actor.kind === "member") {
    const can = await memberPermissionChecker(
      workspaceId,
      actor.userId,
      actor.apiKeyPermissions,
    );
    const denied = firstDeniedAction(automation.actions, can);
    if (denied !== -1) return failAt(denied, NO_PERMISSION);
    actingUserId = actor.userId;
  } else {
    const candidate = actor.triggeredByUserId ?? automation.createdBy;
    if (!candidate)
      return finish("failed", [], "There is no member to run this as");
    // The author may have left since saving the rule.
    if (!(await canActInProject(candidate, workspaceId, automation.projectId)))
      return finish(
        "failed",
        [],
        actor.triggeredByUserId
          ? "The member who triggered this can no longer access the project"
          : "The rule's author is no longer a member of this project",
      );
    actingUserId = candidate;
  }

  // A "left" rule runs after the task moved out, so look it up by workspace.
  let tasks: TaskRow[];
  if (input.taskLeftProject && !isBoard) {
    const moved = await loadWorkspaceTask(input.task.id, workspaceId);
    tasks = moved ? [moved] : [];
  } else {
    tasks = await loadProjectTasks(requestedIds, automation.projectId);
  }
  if (!isBoard && tasks.length === 0)
    return finish("failed", [], "Task not found");

  const subjects = await loadConditionTasks(tasks, workspaceId);
  const matching: TaskRow[] = [];
  for (const task of tasks) {
    const subject = subjects.get(task.id);
    if (!subject) continue;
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
    if (manual) return finish("skipped", [], "No task matched the conditions");
    return {
      runId: null,
      status: "skipped",
      taskCount: 0,
      stepResults: [],
      error: null,
    };
  }

  const actorName =
    (triggeredByUserId ? await loadUserName(triggeredByUserId) : null) ??
    automation.name;
  const runnerUserId = actor.kind === "member" ? actor.userId : null;

  const store = {
    // Not the clicker's window id: their client applied none of these
    // changes, so it must receive the live updates too.
    initiatorId: `automation:${automation.id}`,
    automation: {
      id: automation.id,
      name: automation.name,
      kind: automation.kind,
      chain: [...chain, automation.id],
    },
    // Board runs send one WebSocket refresh at the end, not one per task.
    batchBroadcast: isBoard,
  };

  const stepResults: AutomationStepResult[] = [];
  const processedIds: string[] = [];
  const contextFor = async (task: TaskRow): Promise<ExecutorContext> => ({
    task,
    automation,
    workspaceId,
    actingUserId,
    runnerUserId,
    triggeredByUserId,
    commentContent: input.trigger?.commentContent ?? null,
    now,
    vars: taskVariables(
      task,
      workspaceId,
      actorName,
      await loadTemplateLookups(task),
    ),
  });
  // Per-task socket messages are suppressed on board runs, so the batched
  // refresh must go out even when the run throws.
  const publishBatch = async () => {
    if (isBoard && processedIds.length > 0)
      await publishEvent("tasks.batch_updated", {
        projectId: automation.projectId,
        taskIds: processedIds,
      });
  };
  let failure: string | null;
  try {
    failure = await eventContext.run(store, async () => {
      let last: TaskRow | undefined;
      for (const initial of matching) {
        processedIds.push(initial.id);
        let task = initial;
        for (const [index, action] of automation.actions.entries()) {
          const step = {
            index,
            type: action.type,
            ...(isBoard ? { taskId: task.id } : {}),
          };
          // Checked before the run started.
          const executor = executorFor(action);
          if (!executor) throw new Error(`No executor for ${action.type}`);
          // Whole-run steps (sorting) run once, after every task's steps.
          if (executor.scope === "run") continue;
          try {
            const context = await contextFor(task);
            const result = await executor.execute(action, context);
            stepResults.push(
              result.status === "skipped"
                ? { ...step, status: "skipped", error: result.reason }
                : {
                    ...step,
                    status: "succeeded",
                    ...(result.note ? { note: result.note } : {}),
                  },
            );
          } catch (caught) {
            const error = stepErrorMessage(caught);
            stepResults.push({ ...step, status: "failed", error });
            return error;
          }

          const next = automation.actions[index + 1];
          if (!next) break;
          // The next step sees this step's change.
          const fresh = await reloadTask(task.id);
          if (!fresh) {
            const error = "The task was deleted during the run";
            stepResults.push({
              ...step,
              index: index + 1,
              type: next.type,
              status: "failed",
              error,
            });
            return error;
          }
          task = fresh;
        }
        last = task;
      }

      if (!last) return null;
      for (const [index, action] of automation.actions.entries()) {
        const executor = executorFor(action);
        if (executor?.scope !== "run") continue;
        try {
          const result = await executor.execute(action, await contextFor(last));
          stepResults.push(
            result.status === "skipped"
              ? {
                  index,
                  type: action.type,
                  status: "skipped",
                  error: result.reason,
                }
              : {
                  index,
                  type: action.type,
                  status: "succeeded",
                  ...(result.note ? { note: result.note } : {}),
                },
          );
        } catch (caught) {
          const error = stepErrorMessage(caught);
          stepResults.push({
            index,
            type: action.type,
            status: "failed",
            error,
          });
          return error;
        }
      }
      return null;
    });
  } finally {
    await publishBatch();
  }
  const processed = processedIds.length;

  return finish(
    failure ? "failed" : "succeeded",
    stepResults,
    failure,
    processed,
  );
}
