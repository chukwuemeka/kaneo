import { describe, expect, it } from "vite-plus/test";
import { HttpError } from "@/lib/http-error";
import { toServerIssues } from "./server-issues";

describe("toServerIssues", () => {
  it("attaches issues to their row", () => {
    const error = new HttpError(400, "Invalid", {
      issues: [
        { path: "actions.1.columnId", message: "Unknown column" },
        { path: "conditions.0", message: "Bad condition" },
        { path: "", message: "Something else" },
      ],
    });
    expect(toServerIssues(error, "fallback")).toEqual({
      fields: {
        "actions.1": "Unknown column",
        "conditions.0": "Bad condition",
      },
      general: "Something else",
    });
  });

  it("falls back to the error message", () => {
    expect(
      toServerIssues(
        new HttpError(400, "Unknown column for this project"),
        "x",
      ),
    ).toEqual({ fields: {}, general: "Unknown column for this project" });
    expect(toServerIssues("boom", "fallback").general).toBe("fallback");
  });
});
