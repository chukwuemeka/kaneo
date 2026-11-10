import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { executorContext } from "./executors/test-context";
import { loadConditionTask } from "./load-condition-task";

const { fake } = await vi.hoisted(async () => {
  const { queuedDb } = await import("./queued-db");
  return { fake: queuedDb() };
});
vi.mock("../../database", () => ({ default: fake.db }));

describe("loadConditionTask", () => {
  beforeEach(() => fake.reset());

  it("collects column, labels and custom field values", async () => {
    const { task } = executorContext({
      task: { userId: "user-2", priority: "high" },
    });
    fake.queue(
      { isFinal: true },
      [{ id: "copy-1", name: "bug" }],
      [{ id: "label-bug" }],
      [{ fieldId: "field-1", value: "42" }],
    );

    expect(await loadConditionTask(task, "ws-1")).toEqual({
      columnId: "column-todo",
      columnIsFinal: true,
      // Both the copy and the workspace label match a has_label condition.
      labelIds: ["copy-1", "label-bug"],
      assigneeId: "user-2",
      priority: "high",
      dueDate: null,
      customFieldValues: { "field-1": "42" },
    });
  });

  it("skips the workspace label lookup for an unlabelled task", async () => {
    const { task } = executorContext({ task: { columnId: null } });
    fake.queue([], []);
    const subject = await loadConditionTask(task, "ws-1");
    expect(subject).toMatchObject({ columnIsFinal: false, labelIds: [] });
  });
});
