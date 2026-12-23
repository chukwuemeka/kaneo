import {
  SIMPLE_TRIGGER_EVENTS,
  type SimpleTriggerEvent,
} from "../definition/triggers/event-names";

// Kaneo events an event rule can react to. `task.status_changed` also drives
// `task.moved` rules: a status is the slug of the task's column.
export const SUBSCRIBED_EVENTS = SIMPLE_TRIGGER_EVENTS;

export type SubscribedEvent = SimpleTriggerEvent | "task.project_changed";

// Published events that reach rules under another trigger name: removing
// the assignee is an assignee change too.
export const EVENT_ALIASES: Record<string, SubscribedEvent> = {
  "task.unassigned": "task.assignee_changed",
};

/** What a published event tells the subscriber, read from its payload. */
export type EventSubject = {
  event: SubscribedEvent;
  projectId: string;
  taskId: string;
  // The member who made the change, when there was one.
  actorId: string | null;
  // Automations that led to this change, outermost first.
  automationChain: string[];
  // Only for comment.created: the raw comment, to resolve its mentions.
  commentContent?: string | null;
  // Only for column changes; undefined when the publisher did not say.
  fromColumnId?: string | null;
  toColumnId?: string | null;
  // Only for project changes: which side of the move the rule's project is
  // on, and the project at the other end.
  projectChange?: { direction: "arrived" | "left"; otherProjectId: string };
};

const text = (value: unknown) =>
  typeof value === "string" && value.length > 0 ? value : null;

/**
 * Reads an event payload into a subject, or null when it lacks the project
 * or task (nothing to run against).
 */
export function readEventSubject(
  event: SubscribedEvent,
  payload: unknown,
): EventSubject | null {
  if (typeof payload !== "object" || payload === null) return null;
  const data = payload as Record<string, unknown>;
  const projectId = text(data.projectId);
  const taskId = text(data.taskId);
  if (!projectId || !taskId) return null;

  // task.created's `userId` is the assignee; the creator is `currentUserId`.
  const actorId =
    event === "task.created" ? text(data.currentUserId) : text(data.userId);
  const chain = Array.isArray(data.automationChain)
    ? data.automationChain.filter((id): id is string => typeof id === "string")
    : [];

  const subject: EventSubject = {
    event,
    projectId,
    taskId,
    actorId,
    automationChain: chain,
  };
  if (event === "task.status_changed") {
    if ("oldColumnId" in data) subject.fromColumnId = text(data.oldColumnId);
    if ("newColumnId" in data) subject.toColumnId = text(data.newColumnId);
  }
  if (event === "comment.created") subject.commentContent = text(data.content);
  return subject;
}
