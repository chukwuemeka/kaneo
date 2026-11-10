import { describe, expect, it, vi } from "vite-plus/test";
import { logTime } from "./log-time";
import { executorContext } from "./test-context";

const { createTimeEntry } = vi.hoisted(() => ({ createTimeEntry: vi.fn() }));
vi.mock("../../../time-entry/controllers/create-time-entry", () => ({
  default: createTimeEntry,
}));

describe("logTime", () => {
  it("records a finished entry ending at the run time", async () => {
    await logTime.execute(
      { type: "log_time", durationMinutes: 30, description: "Review" },
      executorContext(),
    );
    expect(createTimeEntry).toHaveBeenCalledWith({
      taskId: "task-1",
      userId: "user-1",
      description: "Review",
      startTime: new Date("2026-11-10T11:30:00.000Z"),
      endTime: new Date("2026-11-10T12:00:00.000Z"),
    });
  });
});
