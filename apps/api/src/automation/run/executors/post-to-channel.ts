import { and, eq } from "drizzle-orm";
import db from "../../../database";
import { integrationTable } from "../../../database/schema";
import { activeIntegrationCondition } from "../../../plugins/active-integration-condition";
import type { AutomationAction } from "../../definition/actions";
import {
  CHANNEL_ESCAPE,
  isChatIntegrationType,
} from "../../delivery/channel-escape";
import { enqueueDelivery } from "../../delivery/enqueue-delivery";
import { renderTemplate } from "../../render-template";
import { type ActionExecutor, AutomationStepError, SUCCEEDED } from "../types";

type Action = Extract<AutomationAction, { type: "post_to_channel" }>;

// The message is rendered and escaped now; the integration's credentials
// are read at delivery, so they never sit in the queue.
export const postToChannel: ActionExecutor<Action> = {
  permissions: () => ({ task: ["update"] }),
  async execute(action, { task, automation, vars }) {
    const [integration] = await db
      .select({ type: integrationTable.type })
      .from(integrationTable)
      .where(
        and(
          eq(integrationTable.id, action.integrationId),
          eq(integrationTable.projectId, task.projectId),
          activeIntegrationCondition(),
        ),
      );
    if (!integration)
      throw new AutomationStepError(
        "The chat integration is no longer connected to this project",
      );
    if (!isChatIntegrationType(integration.type))
      throw new AutomationStepError(
        `${integration.type} is not a chat integration`,
      );
    await enqueueDelivery(automation.id, {
      kind: "channel",
      payload: {
        integrationId: action.integrationId,
        integrationType: integration.type,
        text: renderTemplate(
          // Telegram parses HTML: escape the template too, so stray markup
          // can't make every post fail.
          integration.type === "telegram"
            ? CHANNEL_ESCAPE.telegram(action.messageTemplate)
            : action.messageTemplate,
          vars,
          CHANNEL_ESCAPE[integration.type],
        ),
      },
    });
    return SUCCEEDED;
  },
};
