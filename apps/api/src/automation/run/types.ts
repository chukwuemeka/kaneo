import type { taskTable } from "../../database/schema";
import type { AutomationAction } from "../definition/actions";
import type { AutomationCondition } from "../definition/conditions";
import type { AutomationKind } from "../definition/triggers";
import type { TemplateVariables } from "../render-template";
import type { PermissionMap } from "../../utils/role-permissions";

/**
 * Who a run acts as. Card and board buttons run as the member who clicked
 * them, with that member's permissions. Event and due-date rules run as a
 * project-scoped system actor: the rule was authorized when it was saved, and
 * changes are written under the triggering member (or the rule's author when
 * there is none) and tagged with the rule.
 */
export type AutomationActor =
  | {
      kind: "member";
      userId: string;
      // API key scope, when the click came through an API key.
      apiKeyPermissions?: PermissionMap | null;
    }
  | { kind: "system"; triggeredByUserId: string | null };

export type RunnableAutomation = {
  id: string;
  projectId: string;
  name: string;
  kind: AutomationKind;
  conditions: AutomationCondition[];
  actions: AutomationAction[];
  createdBy: string | null;
};

export type TaskRow = typeof taskTable.$inferSelect;

export type ExecutorContext = {
  task: TaskRow;
  automation: RunnableAutomation;
  workspaceId: string;
  // User the existing controllers act as; activity is attributed to the rule.
  actingUserId: string;
  // The member who clicked, for `actor` assignee targets on manual runs.
  runnerUserId: string | null;
  // The member whose change started the run (the clicker on manual runs).
  triggeredByUserId: string | null;
  // Raw content of the comment that started an event run; null otherwise.
  commentContent: string | null;
  now: Date;
  vars: TemplateVariables;
};

export type ExecutorResult =
  | { status: "succeeded"; note?: string }
  | { status: "skipped"; reason: string };

export const SUCCEEDED: ExecutorResult = { status: "succeeded" };

export type ActionExecutor<A extends AutomationAction = AutomationAction> = {
  // Permissions a member needs to run this step from a button.
  permissions: (action: A) => PermissionMap;
  // "run": the step acts on the whole board (sorting), so the runner calls it
  // once after every task's other steps instead of once per task.
  scope?: "task" | "run";
  execute: (action: A, context: ExecutorContext) => Promise<ExecutorResult>;
};

// An expected step failure, recorded with its message in the run log.
export class AutomationStepError extends Error {}
