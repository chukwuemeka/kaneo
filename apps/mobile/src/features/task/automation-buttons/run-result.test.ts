import { beforeAll, describe, expect, it } from "vite-plus/test";

import { i18n } from "@/lib/i18n";

import { runResultToast } from "./run-result";

beforeAll(async () => {
  await i18n.changeLanguage("en-US");
});

describe("runResultToast", () => {
  it("reports success", () => {
    expect(
      runResultToast("Ship it", {
        status: "succeeded",
        stepResults: [],
        error: null,
      }),
    ).toEqual({ message: "Ship it ran", kind: "success" });
  });

  it("names the failed step, counting from one", () => {
    expect(
      runResultToast("Escalate", {
        status: "failed",
        stepResults: [
          { index: 0, type: "set_priority", status: "succeeded" },
          {
            index: 1,
            type: "add_label",
            status: "failed",
            error: "Couldn't add the label.",
          },
        ],
        error: null,
      }),
    ).toEqual({
      message: "Escalate stopped at step 2: Couldn't add the label.",
      kind: "error",
    });
  });

  it("explains skipped runs", () => {
    expect(
      runResultToast("Ship it", {
        status: "skipped",
        stepResults: [],
        error: null,
      }).kind,
    ).toBe("info");
  });
});
