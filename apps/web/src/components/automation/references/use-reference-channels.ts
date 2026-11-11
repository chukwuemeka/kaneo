import useGetDiscordIntegration from "@/hooks/queries/discord-integration/use-get-discord-integration";
import useGetMattermostIntegration from "@/hooks/queries/mattermost-integration/use-get-mattermost-integration";
import useGetSlackIntegration from "@/hooks/queries/slack-integration/use-get-slack-integration";
import useGetTelegramIntegration from "@/hooks/queries/telegram-integration/use-get-telegram-integration";
import type { NamedOption } from "./automation-references";
import { useAutomationScope } from "./automation-references";

// The project's chat integrations a post_to_channel step can target.
export function useReferenceChannels(enabled = true) {
  const { projectId } = useAutomationScope();
  const options = { enabled };
  const sources = [
    ["Slack", useGetSlackIntegration(projectId, options)],
    ["Discord", useGetDiscordIntegration(projectId, options)],
    ["Mattermost", useGetMattermostIntegration(projectId, options)],
    ["Telegram", useGetTelegramIntegration(projectId, options)],
  ] as const;
  const items: NamedOption[] = sources.flatMap(([name, query]) =>
    query.data ? [{ id: query.data.id, name }] : [],
  );
  return {
    items,
    isLoading: sources.some(([, query]) => query.isLoading),
  };
}
