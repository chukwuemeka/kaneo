import type { TemplateVariables } from "../render-template";
import type { TaskRow } from "./types";

function clientUrl() {
  return process.env.KANEO_CLIENT_URL || "http://localhost:5173";
}

export type TemplateLookups = {
  projectSlug: string | null;
  columnName: string | null;
  assigneeName: string | null;
};

export function taskVariables(
  task: TaskRow,
  workspaceId: string,
  actorName: string,
  lookups: TemplateLookups,
): TemplateVariables {
  return {
    task: {
      title: task.title,
      number: task.number ?? null,
      key:
        lookups.projectSlug && task.number != null
          ? `${lookups.projectSlug}-${task.number}`
          : null,
      status: lookups.columnName ?? task.status,
      assignee: lookups.assigneeName,
      priority: task.priority,
      dueDate: task.dueDate ?? null,
      url: `${clientUrl()}/dashboard/workspace/${workspaceId}/project/${task.projectId}/task/${task.id}`,
    },
    actor: { name: actorName },
  };
}
