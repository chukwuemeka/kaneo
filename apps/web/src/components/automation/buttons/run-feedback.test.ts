import { describe, expect, it } from "vite-plus/test";
import { HttpError } from "@/lib/http-error";
import { runErrorMessage, runFeedback } from "./run-feedback";

const t = (key: string, options?: Record<string, unknown>) =>
  `${key.split(".").at(-1)}${options ? JSON.stringify(options) : ""}`;

const base = { stepResults: [], error: null, taskCount: 1 };

describe("runFeedback", () => {
  it("reports a card success", () => {
    expect(runFeedback("Ship", { ...base, status: "succeeded" }, t)).toEqual({
      variant: "success",
      message: 'succeeded{"name":"Ship"}',
      showRun: false,
    });
  });

  it("names the task count for board runs", () => {
    expect(
      runFeedback(
        "Sort",
        { ...base, status: "succeeded", taskCount: 42 },
        t,
        true,
      ).message,
    ).toBe('succeededBoard{"name":"Sort","count":42}');
  });

  it("explains skipped and loop-stopped runs", () => {
    expect(runFeedback("Ship", { ...base, status: "skipped" }, t).variant).toBe(
      "info",
    );
    expect(
      runFeedback("Ship", { ...base, status: "loop_stopped" }, t),
    ).toMatchObject({ variant: "error", showRun: true });
  });

  it("names the failed step, one-based", () => {
    expect(
      runFeedback(
        "Escalate",
        {
          ...base,
          status: "failed",
          stepResults: [
            { index: 0, type: "set_priority", status: "succeeded" },
            {
              index: 1,
              type: "add_label",
              status: "failed",
              error: "No label",
            },
          ],
        },
        t,
      ).message,
    ).toBe('failed{"name":"Escalate","step":2,"error":"No label"}');
  });

  it("falls back to the run error without a failed step", () => {
    expect(
      runFeedback("X", { ...base, status: "failed", error: "Boom" }, t).message,
    ).toBe('failedRun{"name":"X","error":"Boom"}');
  });
});

describe("runErrorMessage", () => {
  it("words the rate limit, the cap and permission errors", () => {
    expect(runErrorMessage(new HttpError(429, "slow down"), t)).toBe(
      "rateLimited",
    );
    expect(
      runErrorMessage(
        new HttpError(400, "Too many", { code: "BOARD_RUN_TOO_MANY_TASKS" }),
        t,
      ),
    ).toBe('tooMany{"limit":500}');
    expect(runErrorMessage(new HttpError(403, "nope"), t)).toBe("permission");
  });

  it("passes other API messages through", () => {
    // A 400 that only mentions 500 is not the cap.
    expect(runErrorMessage(new HttpError(400, "Step 500 is off"), t)).toBe(
      "Step 500 is off",
    );
    expect(runErrorMessage(new HttpError(400, "Button is off"), t)).toBe(
      "Button is off",
    );
    expect(runErrorMessage(new Error("x"), t)).toBe("unknownError");
  });
});
