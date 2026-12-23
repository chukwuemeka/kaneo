import { describe, expect, it } from "vite-plus/test";
import {
  ACTION_TYPES,
  ACTIONS_AFTER_LEAVING,
  CONDITION_TYPES,
  CONDITIONS_BLOCKED_AFTER_LEAVING,
  actionTypesFor,
  conditionTypesFor,
} from "./catalog";

const change = (direction: "arrived" | "left") =>
  ({ kind: "event", event: "task.project_changed", direction }) as const;

describe("project change triggers", () => {
  it("limits a leaving rule to steps that work without the task", () => {
    expect(actionTypesFor(change("left"))).toEqual(ACTIONS_AFTER_LEAVING);
    const conditions = conditionTypesFor(change("left"));
    for (const type of CONDITIONS_BLOCKED_AFTER_LEAVING) {
      expect(conditions).not.toContain(type);
    }
    expect(conditions).toContain("has_label");
    expect(conditions).toContain("triggered_by_user");
  });

  it("keeps everything for arrived rules", () => {
    expect(conditionTypesFor(change("arrived"))).toEqual(CONDITION_TYPES);
    expect(actionTypesFor(change("arrived"))).toEqual(
      ACTION_TYPES.filter((type) => type !== "sort_column"),
    );
  });

  it("offers copy_to_project to every rule kind", () => {
    expect(ACTION_TYPES).toContain("copy_to_project");
    expect(actionTypesFor({ kind: "manual_card" })).toContain(
      "copy_to_project",
    );
  });

  it("offers add_members to every rule kind", () => {
    expect(ACTION_TYPES).toContain("add_members");
    expect(actionTypesFor({ kind: "manual_card" })).toContain("add_members");
    expect(actionTypesFor({ kind: "due_relative", offset: "-1d" })).toContain(
      "add_members",
    );
  });

  it("offers place_in_column to every rule kind", () => {
    expect(ACTION_TYPES).toContain("place_in_column");
    expect(actionTypesFor({ kind: "event", event: "task.moved" })).toContain(
      "place_in_column",
    );
  });

  it("does not restrict other triggers", () => {
    const trigger = { kind: "event", event: "task.moved" } as const;
    expect(conditionTypesFor(trigger)).toEqual(CONDITION_TYPES);
    expect(actionTypesFor(trigger)).toContain("move_to_column");
  });
});
