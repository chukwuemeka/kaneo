import { describe, expect, it } from "vite-plus/test";
import { collectReferences } from "./collect-references";

describe("collectReferences", () => {
  it("marks a sort's custom field as needing a number field", () => {
    const refs = collectReferences({
      trigger: { kind: "manual_board" },
      conditions: [],
      actions: [
        {
          type: "sort_column",
          by: "custom_field",
          direction: "asc",
          fieldId: "field-1",
        },
        { type: "set_custom_field", fieldId: "field-2", value: "x" },
      ],
    } as never);
    expect([...refs.fieldIds]).toEqual(["field-1", "field-2"]);
    expect([...refs.numberFieldIds]).toEqual(["field-1"]);
  });

  it("maps a copy's column to its destination project", () => {
    const refs = collectReferences({
      trigger: { kind: "manual_board" },
      conditions: [],
      actions: [
        { type: "copy_to_project", projectId: "proj-2", columnId: "col-9" },
      ],
    } as never);
    expect([...refs.projectIds]).toEqual(["proj-2"]);
    expect([...refs.targetColumns]).toEqual([["col-9", "proj-2"]]);
    expect(refs.columnIds.size).toBe(0);
  });

  it("collects a move's target project without a column", () => {
    const refs = collectReferences({
      trigger: { kind: "manual_board" },
      conditions: [],
      actions: [{ type: "move_to_project", targetProjectId: "proj-2" }],
    } as never);
    expect([...refs.projectIds]).toEqual(["proj-2"]);
    expect(refs.targetColumns.size).toBe(0);
    expect(refs.columnIds.size).toBe(0);
  });

  it("maps a move's target column to its project, not the rule's columns", () => {
    const refs = collectReferences({
      trigger: { kind: "manual_board" },
      conditions: [],
      actions: [
        {
          type: "move_to_project",
          targetProjectId: "proj-2",
          targetColumnId: "col-9",
        },
      ],
    } as never);
    expect([...refs.projectIds]).toEqual(["proj-2"]);
    expect([...refs.targetColumns]).toEqual([["col-9", "proj-2"]]);
    expect(refs.columnIds.size).toBe(0);
  });

  it("collects a project-change trigger's other project", () => {
    const refs = collectReferences({
      trigger: {
        kind: "event",
        event: "task.project_changed",
        direction: "arrived",
        otherProjectId: "proj-3",
      },
      conditions: [],
      actions: [{ type: "unassign" }],
    } as never);
    expect([...refs.projectIds]).toEqual(["proj-3"]);
  });

  it("collects the users an add_members action names", () => {
    const refs = collectReferences({
      trigger: { kind: "manual_card" },
      conditions: [],
      actions: [{ type: "add_members", users: ["u1", "u2"], actor: true }],
    } as never);
    expect([...refs.userIds]).toEqual(["u1", "u2"]);
  });
});
