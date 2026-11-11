import { describe, expect, it } from "vite-plus/test";
import type { AutomationAction } from "../definition/actions";
import { executorFor } from "../run/executors";
import { buttonState } from "./button-state";

const supported = (action: AutomationAction) =>
  executorFor(action) !== undefined;
const allow = () => true;

describe("buttonState", () => {
  it("enables a button the member can run", () => {
    expect(
      buttonState(
        { id: "a", enabled: true, actions: [{ type: "unassign" }] },
        allow,
        supported,
      ),
    ).toEqual({
      automationId: "a",
      canRun: true,
      reason: null,
      blockedActionIndex: null,
    });
  });

  it("disables a button with an unsupported action", () => {
    expect(
      buttonState(
        {
          id: "a",
          enabled: true,
          actions: [
            { type: "unassign" },
            { type: "call_webhook", url: "https://example.test/hook" },
          ],
        },
        allow,
        supported,
      ),
    ).toMatchObject({
      canRun: false,
      reason: "unsupported",
      blockedActionIndex: 1,
    });
  });

  it("disables a button the member lacks permission for", () => {
    expect(
      buttonState(
        { id: "a", enabled: true, actions: [{ type: "unassign" }] },
        () => false,
        supported,
      ),
    ).toMatchObject({ canRun: false, reason: "permission" });
  });

  it("disables a turned-off button", () => {
    expect(
      buttonState(
        { id: "a", enabled: false, actions: [{ type: "unassign" }] },
        allow,
        supported,
      ),
    ).toMatchObject({ canRun: false, reason: "disabled" });
  });
});
