import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { resolveDueDate, setDueDate } from "./set-due-date";
import { executorContext } from "./test-context";

const { updateTaskDueDate } = vi.hoisted(() => ({
  updateTaskDueDate: vi.fn(),
}));
vi.mock("../../../task/controllers/update-task-due-date", () => ({
  default: updateTaskDueDate,
}));

const now = new Date("2026-11-10T12:00:00.000Z");

describe("resolveDueDate", () => {
  it("offsets from now or from the current due date", () => {
    expect(
      resolveDueDate(
        { mode: "relative", offset: "+2d", from: "now" },
        null,
        now,
      ),
    ).toEqual(new Date("2026-11-12T00:00:00.000Z"));
    expect(
      resolveDueDate(
        { mode: "relative", offset: "+2h", from: "now" },
        null,
        now,
      ),
    ).toEqual(new Date("2026-11-10T14:00:00.000Z"));
    expect(
      resolveDueDate(
        { mode: "relative", offset: "-1d", from: "due_date" },
        new Date("2026-11-20T00:00:00.000Z"),
        now,
      ),
    ).toEqual(new Date("2026-11-19T00:00:00.000Z"));
  });

  it("fails to offset a missing due date", () => {
    expect(() =>
      resolveDueDate(
        { mode: "relative", offset: "+1d", from: "due_date" },
        null,
        now,
      ),
    ).toThrow("no due date");
  });
});

describe("setDueDate", () => {
  beforeEach(() => vi.clearAllMocks());

  it("sets an absolute date through the due-date controller", async () => {
    await setDueDate.execute(
      {
        type: "set_due_date",
        due: { mode: "absolute", date: "2026-12-01T00:00:00.000Z" },
      },
      executorContext(),
    );
    expect(updateTaskDueDate).toHaveBeenCalledWith({
      id: "task-1",
      dueDate: new Date("2026-12-01T00:00:00.000Z"),
      currentUserId: "user-1",
    });
  });
});
