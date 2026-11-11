import { and, eq } from "drizzle-orm";
import * as v from "valibot";
import db from "../../database";
import { integrationTable } from "../../database/schema";
import { activeIntegrationCondition } from "../../plugins/active-integration-condition";
import { postToDiscord } from "../../plugins/discord/client";
import { discordConfigSchema } from "../../plugins/discord/config";
import { postToMattermost } from "../../plugins/mattermost/client";
import { mattermostConfigSchema } from "../../plugins/mattermost/config";
import { postToSlack } from "../../plugins/slack/client";
import { slackConfigSchema } from "../../plugins/slack/config";
import { postToTelegram } from "../../plugins/telegram/client";
import { telegramConfigSchema } from "../../plugins/telegram/config";
import { DeliveryError } from "./delivery-error";
import type { ChannelDeliveryPayload } from "./payloads";

async function postText(type: string, config: unknown, text: string) {
  switch (type) {
    case "slack": {
      const parsed = v.safeParse(slackConfigSchema, config);
      if (!parsed.success) break;
      return postToSlack(parsed.output.webhookUrl, { text });
    }
    case "discord": {
      const parsed = v.safeParse(discordConfigSchema, config);
      if (!parsed.success) break;
      return postToDiscord(parsed.output.webhookUrl, {
        content: text,
        // Template text is the rule author's; never ping from it either.
        allowed_mentions: { parse: [] },
      });
    }
    case "mattermost": {
      const parsed = v.safeParse(mattermostConfigSchema, config);
      if (!parsed.success) break;
      return postToMattermost(parsed.output.webhookUrl, { text });
    }
    case "telegram": {
      const parsed = v.safeParse(telegramConfigSchema, config);
      if (!parsed.success) break;
      return postToTelegram(parsed.output.botToken, {
        chat_id: parsed.output.chatId,
        message_thread_id: parsed.output.threadId,
        text,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      });
    }
  }
  throw new DeliveryError("integration_config");
}

/** Posts through the project's integration as it is configured now. */
export async function deliverChannel(
  payload: ChannelDeliveryPayload,
  projectId: string,
) {
  const [integration] = await db
    .select({ type: integrationTable.type, config: integrationTable.config })
    .from(integrationTable)
    .where(
      and(
        eq(integrationTable.id, payload.integrationId),
        eq(integrationTable.projectId, projectId),
        activeIntegrationCondition(),
      ),
    );
  if (!integration) throw new DeliveryError("integration_missing");
  let config: unknown;
  try {
    config = JSON.parse(integration.config);
  } catch {
    throw new DeliveryError("integration_config");
  }
  await postText(integration.type, config, payload.text);
}
