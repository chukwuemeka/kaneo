// Task and comment events an event rule can listen to. `integration.*`
// events are modelled separately in event-integration.ts.
export const SIMPLE_TRIGGER_EVENTS = [
  "task.created",
  "task.status_changed",
  "task.assignee_changed",
  "task.priority_changed",
  "task.due_date_changed",
  "task.label_assigned",
  "task.label_unassigned",
  "comment.created",
  "task-relation.created",
] as const;

export type SimpleTriggerEvent = (typeof SIMPLE_TRIGGER_EVENTS)[number];
