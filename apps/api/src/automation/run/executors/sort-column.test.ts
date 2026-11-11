import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { sortColumn } from "./sort-column";
import { executorContext } from "./test-context";

const { sortColumns } = vi.hoisted(() => ({ sortColumns: vi.fn() }));
vi.mock("../../sort/sort-columns", () => ({ sortColumns }));

const action = {
  type: "sort_column" as const,
  columnId: "column-todo",
  by: "due_date" as const,
  direction: "asc" as const,
};

describe("sortColumn", () => {
  beforeEach(() => vi.clearAllMocks());

  it("sorts the project's column as the acting user", async () => {
    await sortColumn.execute(action, executorContext());
    expect(sortColumns).toHaveBeenCalledWith(
      {
        projectId: "project-1",
        columnId: "column-todo",
        by: "due_date",
        direction: "asc",
        fieldId: undefined,
      },
      "user-1",
    );
  });

  it("sorts once per run even when called for every task", async () => {
    const now = new Date("2026-11-10T12:00:00.000Z");
    const first = await sortColumn.execute(action, executorContext({ now }));
    const second = await sortColumn.execute(
      action,
      executorContext({ now, task: { id: "task-2" } }),
    );
    expect(first.status).toBe("succeeded");
    expect(second.status).toBe("skipped");
    expect(sortColumns).toHaveBeenCalledTimes(1);
  });

  it("needs task update permission", () => {
    expect(sortColumn.permissions(action)).toEqual({ task: ["update"] });
  });
});
