import { useEffect, useState } from "react";
import { CardButtonRunner } from "./card-button-runner";
import { useCardButtonRequests } from "./card-button-requests-store";

// Mounted once in the app layout: runs card buttons requested from task
// card context menus, keeping the confirm dialog alive after the menu closes.
export function CardButtonRunHost() {
  const request = useCardButtonRequests((state) => state.request);
  const [scope, setScope] = useState<{
    projectId: string;
    workspaceId: string;
  } | null>(null);

  useEffect(() => {
    if (request && request.projectId !== scope?.projectId)
      setScope({
        projectId: request.projectId,
        workspaceId: request.workspaceId,
      });
  }, [request, scope?.projectId]);

  if (!scope) return null;
  return (
    <CardButtonRunner
      key={scope.projectId}
      projectId={scope.projectId}
      workspaceId={scope.workspaceId}
    />
  );
}
