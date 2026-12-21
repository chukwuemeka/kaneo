import {
  formatRepository,
  getIntegrationStatus,
  type IntegrationStatus,
} from "@/components/project/integrations/get-integration-status";
import {
  REPOSITORY_PROVIDERS,
  type RepositoryProvider,
} from "./repository-providers";
import useGetGiteaIntegration from "@/hooks/queries/gitea-integration/use-get-gitea-integration";
import useGetGithubIntegration from "@/hooks/queries/github-integration/use-get-github-integration";
import useGetGitlabIntegration from "@/hooks/queries/gitlab-integration/use-get-gitlab-integration";
import { useTangledIntegration } from "@/hooks/queries/tangled-integration/use-tangled-integration";

export type RepositoryConnection = RepositoryProvider & {
  status: IntegrationStatus;
};

export function useRepositoryConnections(
  projectId: string,
  { enabled = true }: { enabled?: boolean } = {},
): RepositoryConnection[] {
  const github = useGetGithubIntegration(projectId, { enabled });
  const gitea = useGetGiteaIntegration(projectId, { enabled });
  const gitlab = useGetGitlabIntegration(projectId, { enabled });
  const tangled = useTangledIntegration(projectId, { enabled });

  const statuses = {
    tangled: getIntegrationStatus({
      queryStatus: tangled.status,
      hasData: tangled.data !== undefined,
      configured: Boolean(tangled.data),
      isActive: tangled.data?.isActive,
      detail: tangled.data?.repositoryUrl,
    }),
    github: getIntegrationStatus({
      queryStatus: github.status,
      hasData: github.data !== undefined,
      configured: Boolean(github.data),
      isActive: github.data?.isActive,
      detail: formatRepository(
        github.data?.repositoryOwner,
        github.data?.repositoryName,
      ),
    }),
    gitea: getIntegrationStatus({
      queryStatus: gitea.status,
      hasData: gitea.data !== undefined,
      configured: Boolean(gitea.data),
      isActive: gitea.data?.isActive,
      detail: formatRepository(
        gitea.data?.repositoryOwner,
        gitea.data?.repositoryName,
      ),
    }),
    gitlab: getIntegrationStatus({
      queryStatus: gitlab.status,
      hasData: gitlab.data !== undefined,
      configured: Boolean(gitlab.data),
      isActive: gitlab.data?.isActive,
      detail: gitlab.data?.projectPath,
    }),
  };

  return REPOSITORY_PROVIDERS.map((provider) => ({
    ...provider,
    status: statuses[provider.id],
  }));
}
