import { describe, expect, it } from "vite-plus/test";
import { newDraft } from "./automation-draft";
import {
  actionTypesFor,
  conditionTypesFor,
  defaultAction,
  canAddActionAfter,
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

  it("requires an add_members target", () => {
    const draft = newDraft("event");
    draft.actions = [defaultAction("add_members")];
    expect(validateDraft(draft)).toEqual({ "actions.0": "membersRequired" });
    for (const target of [
      { users: ["u1"] },
      { users: [], actor: true },
      { users: [], originator: true },
    ]) {
      draft.actions = [{ type: "add_members", ...target }];
      expect(validateDraft(draft)).toEqual({});
    }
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

describe("move_to_project", () => {
  const move = (targetProjectId = "p2") => ({
    type: "move_to_project" as const,
    targetProjectId,
  });

  it("accepts a single move as the last action", () => {
    const draft = newDraft("event");
    draft.actions = [defaultAction("unassign"), move()];
    expect(validateDraft(draft)).toEqual({});
  });

  it("asks for a project when blank", () => {
    const draft = newDraft("event");
    draft.actions = [move("  ")];
    expect(validateDraft(draft)).toEqual({ "actions.0": "pickProject" });
  });

  it("requires the move to be last and unique", () => {
    const draft = newDraft("event");
    draft.actions = [move(), defaultAction("unassign")];
    expect(validateDraft(draft)).toEqual({ "actions.0": "moveMustBeLast" });
    draft.actions = [move(), move()];
    expect(validateDraft(draft)).toEqual({
      "actions.0": "moveMustBeLast",
      "actions.1": "oneMoveOnly",
    });
  });

  it("is not offered for integration rules and ends the action list", () => {
    expect(actionTypesFor({ kind: "manual_card" })).toContain(
      "move_to_project",
    );
    expect(
      actionTypesFor({
        kind: "event",
        event: "integration",
        integrationType: "github",
        eventType: "pr_merged",
      }),
    ).toEqual(["move_to_column"]);
    expect(canAddActionAfter([defaultAction("unassign")])).toBe(true);
    expect(canAddActionAfter([])).toBe(true);
    expect(canAddActionAfter([move()])).toBe(false);
  });
});

describe("validateDraft after leaving a project", () => {
  const leaving = () => {
    const draft = newDraft("event");
    draft.trigger = {
      kind: "event",
      event: "task.project_changed",
      direction: "left",
    };
    return draft;
  };

  it("flags steps that need the task in the project", () => {
    const draft = leaving();
    draft.conditions = [{ type: "column_is", columnIds: ["c1"] }];
    draft.actions = [{ type: "move_to_column", columnId: "c1" }];
    expect(validateDraft(draft)).toEqual({
      "conditions.0": "conditionNotAfterLeaving",
      "actions.0": "notAfterLeaving",
    });
  });

  it("accepts a rule that only comments and notifies", () => {
    const draft = leaving();
    draft.conditions = [defaultCondition("is_unassigned")];
    draft.actions = [{ type: "add_comment", template: "x" }];
    expect(validateDraft(draft)).toEqual({});
  });

  it("accepts anything when the task arrived", () => {
    const draft = leaving();
    draft.trigger = {
      kind: "event",
      event: "task.project_changed",
      direction: "arrived",
    };
    draft.conditions = [{ type: "column_is", columnIds: ["c1"] }];
    draft.actions = [{ type: "move_to_column", columnId: "c1" }];
    expect(validateDraft(draft)).toEqual({});
  });
});
