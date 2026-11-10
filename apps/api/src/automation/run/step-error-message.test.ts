import { HTTPException } from "hono/http-exception";
import { describe, expect, it, vi } from "vite-plus/test";
import { stepErrorMessage } from "./step-error-message";
import { AutomationStepError } from "./types";

describe("stepErrorMessage", () => {
  it("keeps expected failure messages", () => {
    expect(stepErrorMessage(new AutomationStepError("Label not found"))).toBe(
      "Label not found",
    );
    expect(
      stepErrorMessage(new HTTPException(403, { message: "No access" })),
    ).toBe("No access");
  });

  it("hides unexpected errors", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(stepErrorMessage(new Error("connection refused at 10.0.0.1"))).toBe(
      "Something went wrong running this step",
    );
  });
});
