import { describe, expect, it } from "vite-plus/test";
import type { AutomationRun } from "@/fetchers/automation/types";
import { runSummary } from "./run-summary";

const t = (key: string, options?: Record<string, unknown>) =>
  options ? `${key} ${JSON.stringify(options)}` : key;

function run(patch: Partial<AutomationRun>): AutomationRun {
  return {
    id: "r1",
    automationId: "a1",
    automationName: "Rule",
    taskId: "t1",
    taskNumber: 4,
    triggeredByUserId: null,
    triggeredByName: null,
    triggerEvent: null,
    status: "succeeded",
    stepResults: [],
    error: null,
    taskCount: null,
    createdAt: "2026-11-11T00:00:00.000Z",
    updatedAt: "2026-11-11T00:00:00.000Z",
    ...patch,
  };
}

describe("runSummary", () => {
  it("has nothing to say about a success", () => {
    expect(runSummary(run({}), t)).toBeNull();
  });

  it("names the failed step", () => {
    expect(
      runSummary(
        run({
          status: "failed",
          stepResults: [
            { index: 0, type: "unassign", status: "succeeded" },
            { index: 1, type: "add_label", status: "failed", error: "Gone" },
          ],
        }),
        t,
      ),
    ).toBe(
      'settings:automations.runLog.stepFailed {"step":2,"total":2,"error":"Gone"}',
    );
  });

  it("explains skipped and stopped runs", () => {
    expect(runSummary(run({ status: "skipped" }), t)).toBe(
      "settings:automations.runLog.skipped",
    );
    expect(runSummary(run({ status: "loop_stopped" }), t)).toBe(
      "settings:automations.runLog.loopStopped",
    );
  });
});
