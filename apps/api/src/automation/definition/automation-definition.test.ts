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
});
