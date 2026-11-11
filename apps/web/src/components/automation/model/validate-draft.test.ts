import { describe, expect, it } from "vite-plus/test";
import { newDraft } from "./automation-draft";
import {
  actionTypesFor,
  conditionTypesFor,
  defaultAction,
  defaultCondition,
  pruneForTrigger,
} from "./catalog";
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

  it("limits repository rules to a column move", () => {
    const draft = newDraft("event");
    draft.trigger = {
      kind: "event",
      event: "integration",
      integrationType: "github",
      eventType: "pr_merged",
    };
    draft.conditions = [defaultCondition("is_unassigned")];
    draft.actions = [
      { type: "move_to_column", columnId: "c1" },
      defaultAction("unassign"),
    ];
    expect(validateDraft(draft)).toEqual({
      conditions: "integrationNoConditions",
      "actions.1": "integrationMoveOnly",
    });
  });
});

describe("pruneForTrigger", () => {
  it("drops what an integration trigger cannot hold", () => {
    const draft = newDraft("event");
    draft.conditions = [defaultCondition("is_unassigned")];
    draft.actions = [
      { type: "move_to_column", columnId: "c1" },
      defaultAction("unassign"),
    ];
    const pruned = pruneForTrigger({
      ...draft,
      trigger: {
        kind: "event",
        event: "integration",
        integrationType: "github",
        eventType: "pr_merged",
      },
    });
    expect(pruned.conditions).toEqual([]);
    expect(pruned.actions).toEqual([
      { type: "move_to_column", columnId: "c1" },
    ]);
    expect(conditionTypesFor(pruned.trigger)).toEqual([]);
    expect(actionTypesFor(pruned.trigger)).toEqual(["move_to_column"]);
  });
});
