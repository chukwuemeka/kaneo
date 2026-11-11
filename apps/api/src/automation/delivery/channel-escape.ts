import { sanitizeDiscordContent } from "../../plugins/discord/client";

export const CHAT_INTEGRATION_TYPES = [
  "slack",
  "discord",
  "mattermost",
  "telegram",
] as const;
export type ChatIntegrationType = (typeof CHAT_INTEGRATION_TYPES)[number];

export function isChatIntegrationType(
  type: string,
): type is ChatIntegrationType {
  return (CHAT_INTEGRATION_TYPES as readonly string[]).includes(type);
}

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Markdown punctuation that would format, link or mention.
const escapeMarkdown = (value: string) =>
  value.replace(/[\\`*_~|[\]()<>#!-]/g, (char) => `\\${char}`);

/**
 * Escapes a substituted template value (a task title, a member's name) for
 * the channel, so task data can neither format nor ping (`@here`, `<!channel>`).
 */
export const CHANNEL_ESCAPE: Record<
  ChatIntegrationType,
  (value: string) => string
> = {
  // Slack mrkdwn: only &, < and > are control characters.
  slack: escapeHtml,
  discord: (value) => sanitizeDiscordContent(escapeMarkdown(value)),
  mattermost: (value) => escapeMarkdown(value).replace(/@/g, "@\u200b"),
  // Messages are sent with parse_mode HTML.
  telegram: escapeHtml,
};
