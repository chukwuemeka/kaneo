import { beforeAll, describe, expect, it, vi } from "vite-plus/test";

import { i18n } from "@/lib/i18n";

class ApiError extends Error {
  constructor(
    message: string,
    public status?: number,
  ) {
    super(message);
  }
}

import { runCardButton, runInvalidationKeys } from "./run-card-button";

beforeAll(async () => {
  await i18n.changeLanguage("en-US");
});

const button = { id: "a1", name: "Ship it" };

describe("runCardButton", () => {
  it("runs the button on the task and reports success", async () => {
    const run = vi.fn().mockResolvedValue({
      runId: "r1",
      status: "succeeded",
      taskCount: 1,
      stepResults: [],
      error: null,
    });
    await expect(runCardButton(button, "t1", run)).resolves.toEqual({
      message: "Ship it ran",
      kind: "success",
    });
    expect(run).toHaveBeenCalledWith("a1", "t1");
  });

  it("explains a refused run without the raw API message", async () => {
    const run = vi
      .fn()
      .mockRejectedValue(new ApiError("You can't run step 2", 403));
    await expect(runCardButton(button, "t1", run)).resolves.toEqual({
      message: "You don't have permission to run every step of this button.",
      kind: "error",
    });
  });

  it("passes on the client's network message", async () => {
    const run = vi.fn().mockRejectedValue(new ApiError("Can't reach it"));
    await expect(runCardButton(button, "t1", run)).resolves.toEqual({
      message: "Can't reach it",
      kind: "error",
    });
  });
});

describe("runInvalidationKeys", () => {
  it("covers only the task, its activity and the buttons", () => {
    expect(runInvalidationKeys("t1", "p1")).toEqual([
      ["task", "t1"],
      ["taskExtras", "t1"],
      ["cardButtons", "p1"],
    ]);
  });
});
