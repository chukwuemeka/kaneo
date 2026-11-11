import { describe, expect, it } from "vite-plus/test";
import { newDraft } from "./automation-draft";
import { defaultAction, defaultCondition } from "./catalog";
import { validateDraft } from "./validate-draft";

describe("validateDraft", () => {
  it("asks for an action and points at blank values", () => {
    const draft = newDraft("event");
    expect(validateDraft(draft)).toEqual({ actions: "noActions" });

    draft.conditions = [defaultCondition("column_is")];
    draft.actions = [
      defaultAction("move_to_column"),
      defaultAction("unassign"),
    ];
    expect(validateDraft(draft)).toEqual({
      "conditions.0": "pickColumn",
      "actions.0": "pickColumn",
    });
  });

  it("requires a label for buttons only", () => {
    const button = newDraft("manual_card");
    button.actions = [defaultAction("unassign")];
    expect(validateDraft(button)).toEqual({ name: "labelRequired" });

    const rule = newDraft("event");
    rule.actions = [defaultAction("unassign")];
    expect(validateDraft(rule)).toEqual({});
  });

  it("checks webhook URLs and recipients", () => {
    const draft = newDraft("event");
    draft.actions = [
      { type: "call_webhook", url: "ftp://example.com" },
      defaultAction("notify_members"),
    ];
    expect(validateDraft(draft)).toEqual({
      "actions.0": "urlInvalid",
      "actions.1": "recipientsRequired",
    });
  });

  it("rejects an unreadable due offset", () => {
    const draft = newDraft("due_relative");
    draft.trigger = { kind: "due_relative", offset: "soon" };
    draft.actions = [defaultAction("unassign")];
    expect(validateDraft(draft)).toEqual({ trigger: "offsetRequired" });
  });
});
