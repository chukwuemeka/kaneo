import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { executorContext } from "./executors/test-context";
import { type TemplateLookups, taskVariables } from "./task-variables";

const noLookups: TemplateLookups = {
  projectSlug: null,
  columnName: null,
  assigneeName: null,
};

describe("taskVariables", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("builds the task link from the client URL", () => {
    vi.stubEnv("KANEO_CLIENT_URL", "https://kaneo.example");
    const { task } = executorContext();
    expect(taskVariables(task, "ws-1", "Ada", noLookups)).toEqual({
      task: {
        title: "Ship it",
        number: 7,
        url: "https://kaneo.example/dashboard/workspace/ws-1/project/project-1/task/task-1",
        key: null,
        status: "to-do",
        assignee: null,
        priority: "low",
        dueDate: null,
      },
      actor: { name: "Ada" },
    });
  });

  it("leaves a missing number empty", () => {
    const { task } = executorContext({ task: { number: null } });
    expect(
      taskVariables(task, "ws-1", "Ada", noLookups).task.number,
    ).toBeNull();
  });

  it("builds the key from the project slug and number", () => {
    const { task } = executorContext();
    const lookups = { ...noLookups, projectSlug: "KAN" };
    expect(taskVariables(task, "ws-1", "Ada", lookups).task.key).toBe("KAN-7");
  });

  it("has no key without a slug or a number", () => {
    const withNumber = executorContext().task;
    expect(
      taskVariables(withNumber, "ws-1", "Ada", noLookups).task.key,
    ).toBeNull();
    const { task } = executorContext({ task: { number: null } });
    const lookups = { ...noLookups, projectSlug: "KAN" };
    expect(taskVariables(task, "ws-1", "Ada", lookups).task.key).toBeNull();
  });

  it("uses the column name, falling back to the task status", () => {
    const { task } = executorContext();
    expect(
      taskVariables(task, "ws-1", "Ada", { ...noLookups, columnName: "Doing" })
        .task.status,
    ).toBe("Doing");
    expect(taskVariables(task, "ws-1", "Ada", noLookups).task.status).toBe(
      "to-do",
    );
  });

  it("passes through the assignee name", () => {
    const { task } = executorContext();
    expect(
      taskVariables(task, "ws-1", "Ada", {
        ...noLookups,
        assigneeName: "Grace",
      }).task.assignee,
    ).toBe("Grace");
  });
});
