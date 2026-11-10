import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { setDueDateActionSchema } from "../../definition/actions/set-due-date";
import { alignToDayStart, resolveDueDate, setDueDate } from "./set-due-date";
import { executorContext } from "./test-context";

const { updateTaskDueDate } = vi.hoisted(() => ({
  updateTaskDueDate: vi.fn(),
}));
vi.mock("../../../task/controllers/update-task-due-date", () => ({
  default: updateTaskDueDate,
}));

const now = new Date("2026-11-10T12:00:00.000Z");
// Local midnight for a member at UTC+1, stored as 23:00 UTC the day before.
const berlinMidnight = new Date("2026-11-19T23:00:00.000Z");

describe("alignToDayStart", () => {
  it("uses the existing due date as the member's day start", () => {
    expect(
      alignToDayStart(new Date("2026-11-12T12:00:00.000Z"), berlinMidnight),
    ).toEqual(new Date("2026-11-11T23:00:00.000Z"));
  });

  it("tolerates the hour a daylight saving change moves midnight", () => {
    // Winter anchor (23:00Z); in summer Berlin midnight is 22:00Z, so
    // 00:30 local on 13 July is 22:30Z on the 12th.
    expect(
      alignToDayStart(new Date("2026-07-12T22:30:00.000Z"), berlinMidnight),
    ).toEqual(new Date("2026-07-12T23:00:00.000Z"));
    // Mid-day results still land on the same local day.
    expect(
      alignToDayStart(new Date("2026-07-12T12:00:00.000Z"), berlinMidnight),
    ).toEqual(new Date("2026-07-11T23:00:00.000Z"));
  });

  it("falls back to UTC midnight without a due date", () => {
    expect(alignToDayStart(new Date("2026-11-12T12:00:00.000Z"), null)).toEqual(
      new Date("2026-11-12T00:00:00.000Z"),
    );
  });
});

describe("resolveDueDate", () => {
  it("adds whole days to the current due date without re-snapping", () => {
    expect(
      resolveDueDate(
        { mode: "relative", offset: "+1d", from: "due_date" },
        berlinMidnight,
        now,
      ),
    ).toEqual(new Date("2026-11-20T23:00:00.000Z"));
  });

  it("offsets from now onto the member's day start", () => {
    expect(
      resolveDueDate(
        { mode: "relative", offset: "+2d", from: "now" },
        berlinMidnight,
        now,
      ),
    ).toEqual(new Date("2026-11-11T23:00:00.000Z"));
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

  it("rejects minute and hour offsets in the definition", () => {
    const parse = (offset: string) =>
      setDueDateActionSchema.safeParse({
        type: "set_due_date",
        due: { mode: "relative", offset },
      }).success;
    expect(parse("+2h")).toBe(false);
    expect(parse("+30m")).toBe(false);
    expect(parse("+1w")).toBe(true);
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
