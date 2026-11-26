import type { EventSubject } from "./event-subject";

const text = (value: unknown) =>
  typeof value === "string" && value.length > 0 ? value : null;

/**
 * Reads a published `task.moved` payload into the two subjects of a project
 * change: one for the project the task arrived in, one for the project it
 * left. Empty when an id is missing or the task did not change project.
 */
export function readProjectChangeSubjects(payload: unknown): EventSubject[] {
  if (typeof payload !== "object" || payload === null) return [];
  const data = payload as Record<string, unknown>;
  const taskId = text(data.taskId);
  const fromProjectId = text(data.fromProjectId);
  const toProjectId = text(data.toProjectId);
  if (!taskId || !fromProjectId || !toProjectId) return [];
  if (fromProjectId === toProjectId) return [];

  const base = {
    event: "task.project_changed" as const,
    taskId,
    actorId: text(data.userId),
    automationChain: Array.isArray(data.automationChain)
      ? data.automationChain.filter(
          (id): id is string => typeof id === "string",
        )
      : [],
  };
  return [
    {
      ...base,
      projectId: toProjectId,
      projectChange: { direction: "arrived", otherProjectId: fromProjectId },
    },
    {
      ...base,
      projectId: fromProjectId,
      projectChange: { direction: "left", otherProjectId: toProjectId },
    },
  ];
}
