import { describe, expect, it } from "vite-plus/test";
import { changedPositions, type SortableTask, sortTasks } from "./sort-order";

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

function task(id: string, overrides: Partial<SortableTask> = {}): SortableTask {
  return {
    id,
    position: 0,
    priority: "no-priority",
    dueDate: null,
    createdAt: day("2026-01-01"),
    ...overrides,
  };
}

const ids = (tasks: SortableTask[]) => tasks.map((t) => t.id);

describe("sortTasks", () => {
  it("sorts by due date with empty dates last in both directions", () => {
    const tasks = [
      task("none", { position: 0 }),
      task("late", { position: 1, dueDate: day("2026-12-01") }),
      task("soon", { position: 2, dueDate: day("2026-11-12") }),
    ];
    expect(ids(sortTasks(tasks, "due_date", "asc"))).toEqual([
      "soon",
      "late",
      "none",
    ]);
    expect(ids(sortTasks(tasks, "due_date", "desc"))).toEqual([
      "late",
      "soon",
      "none",
    ]);
  });

  it("keeps the board order for tasks due the same day", () => {
    const tasks = [
      task("b", { position: 1, dueDate: day("2026-11-12") }),
      task("a", { position: 0, dueDate: day("2026-11-12") }),
    ];
    expect(ids(sortTasks(tasks, "due_date", "desc"))).toEqual(["a", "b"]);
  });

  it("ranks priority and puts no-priority last", () => {
    const tasks = [
      task("none", { priority: "no-priority" }),
      task("low", { priority: "low" }),
      task("urgent", { priority: "urgent" }),
      task("medium", { priority: "medium" }),
    ];
    expect(ids(sortTasks(tasks, "priority", "desc"))).toEqual([
      "urgent",
      "medium",
      "low",
      "none",
    ]);
  });

  it("sorts number custom fields and treats non-numbers as empty", () => {
    const tasks = [
      task("text", { fieldValue: "abc", position: 0 }),
      task("ten", { fieldValue: "10", position: 1 }),
      task("two", { fieldValue: "2", position: 2 }),
      task("empty", { fieldValue: null, position: 3 }),
    ];
    expect(ids(sortTasks(tasks, "custom_field", "asc"))).toEqual([
      "two",
      "ten",
      "text",
      "empty",
    ]);
  });

  it("sorts by creation time", () => {
    const tasks = [
      task("new", { createdAt: day("2026-03-01") }),
      task("old", { createdAt: day("2026-01-01") }),
    ];
    expect(ids(sortTasks(tasks, "created_at", "asc"))).toEqual(["old", "new"]);
  });
});

describe("changedPositions", () => {
  it("returns only tasks whose position moves", () => {
    const ordered = [
      task("a", { position: 0 }),
      task("c", { position: 2 }),
      task("b", { position: 1 }),
    ];
    expect(changedPositions(ordered)).toEqual([
      { id: "c", position: 1 },
      { id: "b", position: 2 },
    ]);
  });

  it("sorts by title ignoring case and comparing numbers naturally", () => {
    const tasks = [
      task("c", { position: 0, title: "task 10" }),
      task("b", { position: 1, title: "Banana" }),
      task("a", { position: 2, title: "apple" }),
      task("d", { position: 3, title: "Task 2" }),
    ];
    expect(ids(sortTasks(tasks, "title", "asc"))).toEqual(["a", "b", "d", "c"]);
    expect(ids(sortTasks(tasks, "title", "desc"))).toEqual([
      "c",
      "d",
      "b",
      "a",
    ]);
  });

  it("breaks title ties by board order and puts blank titles last", () => {
    const tasks = [
      task("blank", { position: 0, title: "  " }),
      task("y", { position: 2, title: "same" }),
      task("x", { position: 1, title: "SAME" }),
    ];
    expect(ids(sortTasks(tasks, "title", "asc"))).toEqual(["x", "y", "blank"]);
    expect(ids(sortTasks(tasks, "title", "desc"))).toEqual(["x", "y", "blank"]);
  });
});
