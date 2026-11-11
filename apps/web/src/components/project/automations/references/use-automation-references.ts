import { useMemo } from "react";
import { useRepositoryConnections } from "@/components/project/automations/references/use-repository-connections";
import { useGetColumns } from "@/hooks/queries/column/use-get-columns";
import useGetCustomFieldsByProject from "@/hooks/queries/custom-field/use-get-custom-fields-by-project";
import useGetDiscordIntegration from "@/hooks/queries/discord-integration/use-get-discord-integration";
import useGetLabelsByWorkspace from "@/hooks/queries/label/use-get-labels-by-workspace";
import useGetMattermostIntegration from "@/hooks/queries/mattermost-integration/use-get-mattermost-integration";
import useGetSlackIntegration from "@/hooks/queries/slack-integration/use-get-slack-integration";
import useGetTelegramIntegration from "@/hooks/queries/telegram-integration/use-get-telegram-integration";
import useGetProjectMembers from "@/hooks/queries/workspace-users/use-get-project-members";
import type { ReferenceLookup } from "../model/describe-automation";
import type {
  AutomationReferences,
  NamedOption,
} from "./automation-references";

function chatChannel(
  name: string,
  integration: { id: string } | null | undefined,
): NamedOption[] {
  return integration ? [{ id: integration.id, name }] : [];
}

// Everything the builder and sentences can point at in one project.
export function useAutomationReferences(
  projectId: string,
  workspaceId: string,
): AutomationReferences {
  const columns = useGetColumns(projectId);
  const labels = useGetLabelsByWorkspace(workspaceId);
  const members = useGetProjectMembers({ workspaceId, projectId });
  const fields = useGetCustomFieldsByProject(projectId);
  const slack = useGetSlackIntegration(projectId);
  const discord = useGetDiscordIntegration(projectId);
  const mattermost = useGetMattermostIntegration(projectId);
  const telegram = useGetTelegramIntegration(projectId);
  const repositories = useRepositoryConnections(projectId);

  return useMemo(() => {
    const labelList = labels.data ?? [];
    const references = {
      columns: columns.data ?? [],
      labels: labelList.filter(
        (label) => label.taskId === null && !label.deletionStartedAt,
      ),
      members: members.data ?? [],
      fields: fields.data ?? [],
      channels: [
        ...chatChannel("Slack", slack.data),
        ...chatChannel("Discord", discord.data),
        ...chatChannel("Mattermost", mattermost.data),
        ...chatChannel("Telegram", telegram.data),
      ],
      providers: repositories
        .filter(
          (repository) =>
            repository.status.state === "connected" ||
            repository.status.state === "paused",
        )
        .map((repository) => repository.id),
    };

    const names: Record<string, Map<string, string>> = {
      column: new Map(references.columns.map((item) => [item.id, item.name])),
      label: new Map(labelList.map((item) => [item.id, item.name])),
      member: new Map(
        references.members.map((item) => [
          item.id,
          item.name || item.email || "",
        ]),
      ),
      field: new Map(references.fields.map((item) => [item.id, item.name])),
      channel: new Map(references.channels.map((item) => [item.id, item.name])),
    };
    const lookup: ReferenceLookup = (kind, id) => names[kind]?.get(id);

    return {
      ...references,
      lookup,
      isLoading: columns.isLoading || labels.isLoading || members.isLoading,
    };
  }, [
    columns.data,
    columns.isLoading,
    labels.data,
    labels.isLoading,
    members.data,
    members.isLoading,
    fields.data,
    slack.data,
    discord.data,
    mattermost.data,
    telegram.data,
    repositories,
  ]);
}
