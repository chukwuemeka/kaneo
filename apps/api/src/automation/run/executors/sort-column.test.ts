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
    sortColumns.mockResolvedValueOnce([{ id: "t", position: 0 }]);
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

  it("runs once per run and skips a column already in order", async () => {
    expect(sortColumn.scope).toBe("run");
    sortColumns.mockResolvedValueOnce([]);
    const result = await sortColumn.execute(action, executorContext());
    expect(result.status).toBe("skipped");
  });

  it("needs task update permission", () => {
    expect(sortColumn.permissions(action)).toEqual({ task: ["update"] });
  });
});
