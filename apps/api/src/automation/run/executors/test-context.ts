import type { ExecutorContext, TaskRow } from "../types";

/** A task and run context for executor tests; override what a test needs. */
export function executorContext(
  overrides: Partial<Omit<ExecutorContext, "task">> & {
    task?: Partial<TaskRow>;
  } = {},
): ExecutorContext {
  const { task, ...rest } = overrides;
  return {
    task: {
      id: "task-1",
      projectId: "project-1",
      title: "Ship it",
      number: 7,
      status: "to-do",
      columnId: "column-todo",
      userId: null,
      priority: "low",
      dueDate: null,
      ...task,
    } as TaskRow,
    automation: {
      id: "automation-1",
      projectId: "project-1",
      name: "Close out",
      kind: "manual_card",
      conditions: [],
      actions: [],
      createdBy: "author-1",
    },
    workspaceId: "workspace-1",
    actingUserId: "user-1",
    runnerUserId: "user-1",
    triggeredByUserId: "user-1",
    commentContent: null,
    now: new Date("2026-11-10T12:00:00.000Z"),
    vars: {
      task: {
        title: "Ship it",
        number: 7,
        url: "http://kaneo.test/task-1",
        key: "WEB-7",
        status: "To do",
        assignee: null,
        priority: "low",
        dueDate: null,
      },
      actor: { name: "Ada" },
    },
    ...rest,
  };
}
