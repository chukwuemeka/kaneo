import { describe, expect, it } from "vite-plus/test";
import { automationDefinitionSchema } from "./automation-definition";

const parse = (value: unknown) => automationDefinitionSchema.safeParse(value);

describe("automationDefinitionSchema", () => {
  it("accepts an event rule and defaults conditions", () => {
    const result = parse({
      trigger: { kind: "event", event: "task.moved", toColumnId: "done" },
      actions: [{ type: "unassign" }],
    });
    expect(result.success).toBe(true);
    expect(result.data?.conditions).toEqual([]);
  });

  it("accepts integration triggers and relative due dates", () => {
    expect(
      parse({
        trigger: {
          kind: "event",
          event: "integration",
          integrationType: "github",
          eventType: "pull_request_merged",
        },
        actions: [
          { type: "move_to_column", columnId: "done" },
          { type: "set_due_date", due: { mode: "relative", offset: "+3d" } },
        ],
      }).success,
    ).toBe(true);
  });

  it("rejects unknown types and malformed offsets", () => {
    expect(
      parse({
        trigger: { kind: "event", event: "task.deleted" },
        actions: [{ type: "unassign" }],
      }).success,
    ).toBe(false);
    expect(
      parse({
        trigger: { kind: "due_relative", offset: "2 days" },
        actions: [{ type: "unassign" }],
      }).success,
    ).toBe(false);
    expect(
      parse({
        trigger: { kind: "manual_card" },
        actions: [{ type: "explode" }],
      }).success,
    ).toBe(false);
  });

  it("requires at least one action", () => {
    expect(
      parse({ trigger: { kind: "manual_card" }, actions: [] }).success,
    ).toBe(false);
  });

  it("allows an actor assignee except in due-date rules", () => {
    const assignMe = { type: "set_assignee", assignee: { kind: "actor" } };
    expect(
      parse({ trigger: { kind: "manual_card" }, actions: [assignMe] }).success,
    ).toBe(true);
    expect(
      parse({
        trigger: { kind: "event", event: "task.created" },
        actions: [assignMe],
      }).success,
    ).toBe(true);
    expect(
      parse({
        trigger: { kind: "due_relative", offset: "-2d" },
        actions: [assignMe],
      }).success,
    ).toBe(false);
    expect(
      parse({
        trigger: { kind: "due_relative", offset: "-2d" },
        actions: [
          { type: "set_assignee", assignee: { kind: "user", userId: "ada" } },
        ],
      }).success,
    ).toBe(true);
  });

  it("limits sort_column to board buttons", () => {
    const sort = { type: "sort_column", by: "due_date" };
    expect(
      parse({ trigger: { kind: "manual_board" }, actions: [sort] }).success,
    ).toBe(true);
    expect(
      parse({ trigger: { kind: "manual_card" }, actions: [sort] }).success,
    ).toBe(false);
  });

  it("limits trigger-source conditions to event rules", () => {
    const definition = (kind: string) => ({
      trigger:
        kind === "event"
          ? { kind, event: "task.created" }
          : { kind: "manual_card" },
      conditions: [{ type: "not_triggered_by_automation" }],
      actions: [{ type: "unassign" }],
    });
    expect(parse(definition("event")).success).toBe(true);
    expect(parse(definition("manual_card")).success).toBe(false);
  });

  it("requires a recipient and a field for custom-field sorts", () => {
    expect(
      parse({
        trigger: { kind: "manual_card" },
        actions: [
          { type: "notify_members", recipients: {}, messageTemplate: "Hi" },
        ],
      }).success,
    ).toBe(false);
    expect(
      parse({
        trigger: { kind: "manual_board" },
        actions: [{ type: "sort_column", by: "custom_field" }],
      }).success,
    ).toBe(false);
  });

  describe("copy_to_project", () => {
    const trigger = { kind: "manual_card" };
    const copy = { type: "copy_to_project", projectId: "proj1" };

    it("accepts the action with and without columnId, anywhere in the list", () => {
      expect(parse({ trigger, actions: [copy] }).success).toBe(true);
      expect(
        parse({
          trigger,
          actions: [copy, { ...copy, columnId: "col1" }, { type: "unassign" }],
        }).success,
      ).toBe(true);
    });

    it("rejects a missing projectId", () => {
      expect(
        parse({ trigger, actions: [{ type: "copy_to_project" }] }).success,
      ).toBe(false);
    });
  });

  describe("move_to_project", () => {
    const trigger = { kind: "manual_card" };
    const move = { type: "move_to_project", targetProjectId: "proj1" };

    it("accepts the action with and without targetColumnId", () => {
      expect(parse({ trigger, actions: [move] }).success).toBe(true);
      expect(
        parse({
          trigger,
          actions: [{ ...move, targetColumnId: "col1" }],
        }).success,
      ).toBe(true);
    });

    it("rejects a missing targetProjectId", () => {
      expect(
        parse({ trigger, actions: [{ type: "move_to_project" }] }).success,
      ).toBe(false);
    });

    it("accepts the move as the last of several actions", () => {
      expect(
        parse({ trigger, actions: [{ type: "unassign" }, move] }).success,
      ).toBe(true);
    });

    it("rejects a move that is not the last action", () => {
      const result = parse({ trigger, actions: [move, { type: "unassign" }] });
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.message).toBe(
        "move_to_project must be the last action.",
      );
    });

    it("rejects two moves", () => {
      const result = parse({ trigger, actions: [move, move] });
      expect(result.success).toBe(false);
      expect(
        result.error?.issues.some(
          (issue) =>
            issue.message === "Only one move_to_project action is allowed.",
        ),
      ).toBe(true);
    });
  });

  describe("task.project_changed", () => {
    const left = {
      kind: "event",
      event: "task.project_changed",
      direction: "left",
    };
    const arrived = { ...left, direction: "arrived", otherProjectId: "p2" };

    it("accepts arrived and left triggers", () => {
      expect(
        parse({ trigger: arrived, actions: [{ type: "unassign" }] }).success,
      ).toBe(true);
      expect(
        parse({
          trigger: left,
          actions: [{ type: "add_comment", template: "Moved" }],
        }).success,
      ).toBe(true);
    });

    it("rejects an unknown direction", () => {
      expect(
        parse({
          trigger: { ...left, direction: "sideways" },
          actions: [{ type: "unassign" }],
        }).success,
      ).toBe(false);
    });

    it("limits a left trigger to actions that don't touch the task", () => {
      for (const action of [
        { type: "move_to_column", columnId: "c" },
        { type: "set_priority", priority: "high" },
      ])
        expect(parse({ trigger: left, actions: [action] }).success).toBe(false);
    });

    it("rejects project-scoped conditions on a left trigger", () => {
      const result = parse({
        trigger: left,
        conditions: [{ type: "column_is", columnIds: ["c"] }],
        actions: [{ type: "add_comment", template: "Moved" }],
      });
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.path).toEqual(["conditions", 0, "type"]);
    });

    it("accepts a left trigger with a task-level condition", () => {
      expect(
        parse({
          trigger: left,
          conditions: [{ type: "priority_is", priorities: ["high"] }],
          actions: [{ type: "add_comment", template: "Moved" }],
        }).success,
      ).toBe(true);
    });

    it("lets an arrived trigger use any action and condition", () => {
      expect(
        parse({
          trigger: arrived,
          conditions: [{ type: "column_is", columnIds: ["c"] }],
          actions: [
            { type: "move_to_column", columnId: "c" },
            { type: "set_priority", priority: "high" },
          ],
        }).success,
      ).toBe(true);
    });
  });
  describe("add_members", () => {
    const manual = { kind: "manual_card" };

    it("accepts users, actor or originator", () => {
      for (const action of [
        { users: ["u1"] },
        { actor: true },
        { originator: true },
      ])
        expect(
          parse({
            trigger: manual,
            actions: [{ type: "add_members", ...action }],
          }).success,
        ).toBe(true);
    });

    it("requires at least one target", () => {
      for (const action of [
        {},
        { users: [] },
        { actor: false, originator: false },
      ])
        expect(
          parse({
            trigger: manual,
            actions: [{ type: "add_members", ...action }],
          }).success,
        ).toBe(false);
    });

    it("rejects the actor on due-date rules but allows the originator", () => {
      const trigger = { kind: "due_relative", offset: "-1d" };
      expect(
        parse({ trigger, actions: [{ type: "add_members", actor: true }] })
          .success,
      ).toBe(false);
      expect(
        parse({
          trigger,
          actions: [{ type: "add_members", originator: true }],
        }).success,
      ).toBe(true);
    });
  });
});
