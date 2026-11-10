import type { TemplateVariables } from "../render-template";
import type { TaskRow } from "./types";

function clientUrl() {
  return process.env.KANEO_CLIENT_URL || "http://localhost:5173";
}

export function taskVariables(
  task: TaskRow,
  workspaceId: string,
  actorName: string,
): TemplateVariables {
  return {
    task: {
      title: task.title,
      number: task.number ?? null,
      url: `${clientUrl()}/dashboard/workspace/${workspaceId}/project/${task.projectId}/task/${task.id}`,
    },
    actor: { name: actorName },
  };
}
