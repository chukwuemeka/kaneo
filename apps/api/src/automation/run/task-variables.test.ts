import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { executorContext } from "./executors/test-context";
import { taskVariables } from "./task-variables";

describe("taskVariables", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("builds the task link from the client URL", () => {
    vi.stubEnv("KANEO_CLIENT_URL", "https://kaneo.example");
    const { task } = executorContext();
    expect(taskVariables(task, "ws-1", "Ada")).toEqual({
      task: {
        title: "Ship it",
        number: 7,
        url: "https://kaneo.example/dashboard/workspace/ws-1/project/project-1/task/task-1",
      },
      actor: { name: "Ada" },
    });
  });

  it("leaves a missing number empty", () => {
    const { task } = executorContext({ task: { number: null } });
    expect(taskVariables(task, "ws-1", "Ada").task.number).toBeNull();
  });
});
