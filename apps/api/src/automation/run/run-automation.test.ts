import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { currentAutomationChain, eventContext } from "../../events";
import type { AutomationAction } from "../definition/actions";
import { executorContext } from "./executors/test-context";
import { runAutomation } from "./run-automation";
import type { ActionExecutor, RunnableAutomation, TaskRow } from "./types";

const mocks = vi.hoisted(() => ({
  queries: {
    loadWorkspaceId: vi.fn(),
    loadProjectTasks: vi.fn(),
    loadWorkspaceTask: vi.fn(),
    reloadTask: vi.fn(),
    loadUserName: vi.fn(),
    canActInProject: vi.fn(),
    loadTemplateLookups: vi.fn(),
  },
  recordRun: vi.fn(),
  can: vi.fn(),
  executors: new Map<string, ActionExecutor>(),
  publishEvent: vi.fn(),
}));
vi.mock("./run-queries", () => mocks.queries);
vi.mock("./record-run", () => ({ recordRun: mocks.recordRun }));
vi.mock("./member-permissions", () => ({
  memberPermissionChecker: async () => mocks.can,
}));
vi.mock("./load-condition-task", () => ({
  loadConditionTasks: async (tasks: TaskRow[]) =>
    new Map(
      tasks.map((task) => [
        task.id,
        {
          columnId: task.columnId,
          columnIsFinal: false,
          labelIds: [],
          assigneeId: task.userId,
          priority: task.priority,
          dueDate: task.dueDate,
          customFieldValues: {},
        },
      ]),
    ),
}));
vi.mock("../../events", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../events")>()),
  publishEvent: mocks.publishEvent,
}));
vi.mock("./executors", () => ({
  executorFor: (action: AutomationAction) => mocks.executors.get(action.type),
}));

const calls: string[] = [];
function executor(
  name: string,
  behave: () => Promise<void> | void = () => {},
): ActionExecutor {
  return {
    permissions: () => ({ task: [name] }),
    async execute(_action, context) {
      calls.push(`${name}:${context.task.id}:${context.actingUserId}`);
      await behave();
      return { status: "succeeded" };
    },
  };
}

const task = (id: string) => executorContext({ task: { id } }).task;

function automation(
  actions: AutomationAction[],
  overrides: Partial<RunnableAutomation> = {},
): RunnableAutomation {
  return {
    id: "rule-1",
    projectId: "project-1",
    name: "Rule",
    kind: "manual_card",
    conditions: [],
    actions,
    createdBy: "author-1",
    ...overrides,
  };
}

const priority = { type: "set_priority", priority: "high" } as const;
const unassign = { type: "unassign" } as const;
const comment = { type: "add_comment", template: "x" } as const;
const member = { kind: "member", userId: "user-1" } as const;

beforeEach(() => {
  vi.clearAllMocks();
  calls.length = 0;
  mocks.executors.clear();
  mocks.executors.set("set_priority", executor("priority"));
  mocks.executors.set("unassign", executor("unassign"));
  mocks.queries.loadWorkspaceId.mockResolvedValue("ws-1");
  mocks.queries.loadProjectTasks.mockImplementation(async (ids: string[]) =>
    ids.map(task),
  );
  mocks.queries.reloadTask.mockImplementation(async (id: string) => task(id));
  mocks.queries.loadUserName.mockResolvedValue("Ada");
  mocks.queries.canActInProject.mockResolvedValue(true);
  mocks.queries.loadTemplateLookups.mockResolvedValue({
    projectSlug: "WEB",
    columnName: "To do",
    assigneeName: null,
  });
  mocks.recordRun.mockResolvedValue("run-1");
  mocks.can.mockReturnValue(true);
});

describe("runAutomation", () => {
  describe("taskLeftProject", () => {
    beforeEach(() => {
      mocks.queries.loadProjectTasks.mockResolvedValue([]);
      mocks.queries.loadWorkspaceTask.mockImplementation(async (id: string) =>
        task(id),
      );
    });

    it("loads the task by workspace instead of project", async () => {
      const summary = await runAutomation(automation([priority]), {
        task: { id: "a" },
        actor: member,
        taskLeftProject: true,
      });
      expect(mocks.queries.loadWorkspaceTask).toHaveBeenCalledWith("a", "ws-1");
      expect(summary.status).toBe("succeeded");
    });

    it("is not found when the task is outside the workspace", async () => {
      mocks.queries.loadWorkspaceTask.mockResolvedValue(null);
      const summary = await runAutomation(automation([priority]), {
        task: { id: "a" },
        actor: member,
        taskLeftProject: true,
      });
      expect(summary).toMatchObject({
        status: "failed",
        error: "Task not found",
      });
    });

    it("is not found without the flag", async () => {
      const summary = await runAutomation(automation([priority]), {
        task: { id: "a" },
        actor: member,
      });
      expect(mocks.queries.loadWorkspaceTask).not.toHaveBeenCalled();
      expect(summary.error).toBe("Task not found");
    });
  });

  it("sorts once, after every task's other steps, on board runs", async () => {
    mocks.executors.set("sort_column", {
      ...executor("sort"),
      scope: "run",
    });
    const summary = await runAutomation(
      automation(
        [{ type: "sort_column", by: "due_date", direction: "asc" }, priority],
        { kind: "manual_board" },
      ),
      { taskIds: ["a", "b"], actor: member },
    );
    expect(calls).toEqual([
      "priority:a:user-1",
      "priority:b:user-1",
      "sort:b:user-1",
    ]);
    expect(summary.stepResults.at(-1)).toMatchObject({
      index: 0,
      type: "sort_column",
      status: "succeeded",
    });
  });

  it("sends one batched refresh for a board run", async () => {
    let batched: unknown;
    mocks.executors.set(
      "set_priority",
      executor("priority", () => {
        batched = eventContext.getStore()?.batchBroadcast;
      }),
    );
    await runAutomation(automation([priority], { kind: "manual_board" }), {
      taskIds: ["a", "b"],
      actor: member,
    });
    expect(batched).toBe(true);
    expect(mocks.publishEvent).toHaveBeenCalledTimes(1);
    expect(mocks.publishEvent).toHaveBeenCalledWith("tasks.batch_updated", {
      projectId: "project-1",
      taskIds: ["a", "b"],
    });
  });

  it("still sends the batched refresh when a board run throws", async () => {
    mocks.queries.reloadTask.mockRejectedValue(new Error("db down"));
    await expect(
      runAutomation(
        automation([priority, unassign], { kind: "manual_board" }),
        {
          taskIds: ["a"],
          actor: member,
        },
      ),
    ).rejects.toThrow("db down");
    expect(mocks.publishEvent).toHaveBeenCalledWith("tasks.batch_updated", {
      projectId: "project-1",
      taskIds: ["a"],
    });
  });

  it("does not batch card runs", async () => {
    await runAutomation(automation([priority]), {
      task: { id: "a" },
      actor: member,
    });
    expect(mocks.publishEvent).not.toHaveBeenCalled();
  });

  it("runs the steps in order and logs success", async () => {
    const summary = await runAutomation(automation([priority, unassign]), {
      task: { id: "task-1" },
      actor: member,
    });
    expect(calls).toEqual(["priority:task-1:user-1", "unassign:task-1:user-1"]);
    expect(summary).toMatchObject({ status: "succeeded", runId: "run-1" });
    expect(mocks.recordRun).toHaveBeenCalledWith(
      expect.objectContaining({ taskId: "task-1", taskCount: null }),
    );
  });

  it("refreshes placeholder lookups from the task reloaded after each step", async () => {
    const seen: unknown[] = [];
    const record: ActionExecutor = {
      permissions: () => ({ task: [] }),
      async execute(_action, context) {
        seen.push(context.vars);
        return { status: "succeeded" };
      },
    };
    mocks.executors.set("set_priority", record);
    mocks.executors.set("unassign", record);
    const moved = { ...task("task-1"), columnId: "col-2" };
    mocks.queries.reloadTask.mockResolvedValueOnce(moved);
    mocks.queries.loadTemplateLookups
      .mockResolvedValueOnce({
        projectSlug: "WEB",
        columnName: "To do",
        assigneeName: null,
      })
      .mockResolvedValueOnce({
        projectSlug: "WEB",
        columnName: "Done",
        assigneeName: null,
      });
    await runAutomation(automation([priority, unassign]), {
      task: { id: "task-1" },
      actor: member,
    });
    expect(mocks.queries.loadTemplateLookups).toHaveBeenCalledTimes(2);
    expect(mocks.queries.loadTemplateLookups).toHaveBeenLastCalledWith(moved);
    expect(seen).toHaveLength(2);
    expect(seen[0]).toMatchObject({ task: { status: "To do" } });
    expect(seen[1]).toMatchObject({ task: { status: "Done" } });
  });

  it("stops on the first failing step", async () => {
    mocks.executors.set(
      "set_priority",
      executor("priority", () => {
        throw new Error("boom");
      }),
    );
    vi.spyOn(console, "error").mockImplementation(() => {});
    const summary = await runAutomation(automation([priority, unassign]), {
      task: { id: "task-1" },
      actor: member,
    });
    expect(calls).toEqual(["priority:task-1:user-1"]);
    expect(summary.status).toBe("failed");
    expect(summary.stepResults).toEqual([
      expect.objectContaining({ index: 0, status: "failed" }),
    ]);
  });

  it("fails an unsupported step before changing anything", async () => {
    const summary = await runAutomation(automation([priority, comment]), {
      task: { id: "task-1" },
      actor: member,
    });
    expect(calls).toEqual([]);
    expect(summary.stepResults).toEqual([
      expect.objectContaining({
        index: 1,
        type: "add_comment",
        status: "failed",
      }),
    ]);
  });

  it("refuses a member missing a step's permission", async () => {
    mocks.can.mockImplementation(
      (p: { task: string[] }) => p.task[0] !== "unassign",
    );
    const summary = await runAutomation(automation([priority, unassign]), {
      task: { id: "task-1" },
      actor: member,
    });
    expect(calls).toEqual([]);
    expect(summary.stepResults[0]).toMatchObject({
      index: 1,
      status: "failed",
    });
  });

  it("runs a system rule as the triggering member", async () => {
    await runAutomation(automation([priority], { kind: "event" }), {
      task: { id: "task-1" },
      actor: { kind: "system", triggeredByUserId: "ada" },
    });
    expect(calls).toEqual(["priority:task-1:ada"]);
  });

  it("falls back to the rule's author when no member triggered it", async () => {
    await runAutomation(automation([priority], { kind: "due_relative" }), {
      task: { id: "task-1" },
      actor: { kind: "system", triggeredByUserId: null },
    });
    expect(mocks.queries.canActInProject).toHaveBeenCalledWith(
      "author-1",
      "ws-1",
      "project-1",
    );
    expect(calls).toEqual(["priority:task-1:author-1"]);
  });

  it("fails clearly when the author was removed", async () => {
    mocks.queries.canActInProject.mockResolvedValue(false);
    const summary = await runAutomation(
      automation([priority], { kind: "due_relative" }),
      {
        task: { id: "task-1" },
        actor: { kind: "system", triggeredByUserId: null },
      },
    );
    expect(calls).toEqual([]);
    expect(summary).toMatchObject({
      status: "failed",
      error: "The rule's author is no longer a member of this project",
    });
  });

  it("fails when the triggering member lost access to the project", async () => {
    mocks.queries.canActInProject.mockResolvedValue(false);
    const summary = await runAutomation(
      automation([priority], { kind: "event" }),
      {
        task: { id: "task-1" },
        actor: { kind: "system", triggeredByUserId: "ada" },
      },
    );
    expect(mocks.queries.canActInProject).toHaveBeenCalledWith(
      "ada",
      "ws-1",
      "project-1",
    );
    expect(calls).toEqual([]);
    expect(summary.error).toBe(
      "The member who triggered this can no longer access the project",
    );
  });

  it("stops a loop from an explicit chain", async () => {
    const summary = await runAutomation(automation([priority]), {
      task: { id: "task-1" },
      actor: member,
      trigger: { automationChain: ["rule-1"] },
    });
    expect(summary.status).toBe("loop_stopped");
    expect(calls).toEqual([]);
  });

  it("keeps the chain across a setImmediate boundary", async () => {
    let seen: readonly string[] = [];
    mocks.executors.set(
      "set_priority",
      executor(
        "priority",
        () =>
          new Promise<void>((resolve) =>
            setImmediate(() => {
              seen = currentAutomationChain();
              resolve();
            }),
          ),
      ),
    );
    await runAutomation(automation([priority]), {
      task: { id: "task-1" },
      actor: member,
      trigger: { automationChain: ["rule-0"] },
    });
    expect(seen).toEqual(["rule-0", "rule-1"]);
  });

  it("counts only the board tasks it processed", async () => {
    let n = 0;
    mocks.executors.set(
      "set_priority",
      executor("priority", () => {
        n += 1;
        if (n === 2) throw new Error("second fails");
      }),
    );
    vi.spyOn(console, "error").mockImplementation(() => {});
    const summary = await runAutomation(
      automation([priority], { kind: "manual_board" }),
      { taskIds: ["a", "b", "c"], actor: member },
    );
    expect(summary).toMatchObject({ status: "failed", taskCount: 2 });
  });

  it("points at the next step when the task is deleted mid-run", async () => {
    mocks.queries.reloadTask.mockResolvedValue(undefined);
    const summary = await runAutomation(automation([priority, unassign]), {
      task: { id: "task-1" },
      actor: member,
    });
    expect(summary.status).toBe("failed");
    expect(summary.stepResults[1]).toMatchObject({
      index: 1,
      type: "unassign",
      status: "failed",
      error: "The task was deleted during the run",
    });
  });
});
