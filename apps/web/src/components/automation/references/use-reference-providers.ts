import { useAutomationScope } from "./automation-references";
import { useRepositoryConnections } from "./use-repository-connections";

// Repository providers connected to the project, e.g. "github".
export function useReferenceProviders(enabled = true) {
  const { projectId } = useAutomationScope();
  const connections = useRepositoryConnections(projectId, { enabled });
  return {
    items: connections
      .filter(
        (connection) =>
          connection.status.state === "connected" ||
          connection.status.state === "paused",
      )
      .map((connection) => connection.id as string),
    isLoading:
      enabled &&
      connections.some((connection) => connection.status.state === "loading"),
  };
}
