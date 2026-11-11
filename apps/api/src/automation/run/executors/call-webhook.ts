import type { AutomationAction } from "../../definition/actions";
import { enqueueDelivery } from "../../delivery/enqueue-delivery";
import type { WebhookBody } from "../../delivery/payloads";
import { loadAutomationWebhookSecret } from "../../delivery/webhook-secret";
import {
  type ActionExecutor,
  AutomationStepError,
  type ExecutorContext,
  SUCCEEDED,
} from "../types";

type Action = Extract<AutomationAction, { type: "call_webhook" }>;

export const NO_SIGNING_SECRET =
  "Generate a signing secret for this automation before it calls a webhook";

/** Only fields any member who can see the project can see. */
export function webhookBody({
  task,
  automation,
  workspaceId,
  vars,
  now,
}: ExecutorContext): WebhookBody {
  return {
    event: "automation.call_webhook",
    sentAt: now.toISOString(),
    automation: { id: automation.id, name: automation.name },
    workspaceId,
    projectId: task.projectId,
    task: {
      id: task.id,
      number: task.number ?? null,
      title: task.title,
      url: vars.task.url,
      status: task.status,
      priority: task.priority ?? null,
      dueDate: task.dueDate ? new Date(task.dueDate).toISOString() : null,
    },
    actor: { name: vars.actor.name },
  };
}

// The URL was SSRF-checked on save and is checked again, with its DNS
// answers, at delivery; the run itself does no network I/O.
export const callWebhook: ActionExecutor<Action> = {
  permissions: () => ({ task: ["update"] }),
  async execute(action, context) {
    if (!(await loadAutomationWebhookSecret(context.automation.id)))
      throw new AutomationStepError(NO_SIGNING_SECRET);
    await enqueueDelivery(context.automation.id, {
      kind: "webhook",
      payload: { url: action.url, body: webhookBody(context) },
    });
    return SUCCEEDED;
  },
};
