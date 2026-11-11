import { describe, expect, it } from "vite-plus/test";
import type { EventSubject } from "./event-subject";
import { triggerMatches } from "./trigger-matches";

const subject = (overrides: Partial<EventSubject> = {}): EventSubject => ({
  event: "task.status_changed",
  projectId: "p",
  taskId: "t",
  actorId: null,
  automationChain: [],
  fromColumnId: "todo",
  toColumnId: "done",
  ...overrides,
});

describe("triggerMatches", () => {
  it("matches simple events by name", () => {
    const trigger = { kind: "event", event: "comment.created" } as const;
    expect(triggerMatches(trigger, subject({ event: "comment.created" }))).toBe(
      true,
    );
    expect(triggerMatches(trigger, subject())).toBe(false);
  });

  it("matches task.moved on a column change with its filters", () => {
    const moved = { kind: "event", event: "task.moved" } as const;
    expect(triggerMatches(moved, subject())).toBe(true);
    expect(triggerMatches({ ...moved, toColumnId: "done" }, subject())).toBe(
      true,
    );
    expect(triggerMatches({ ...moved, toColumnId: "todo" }, subject())).toBe(
      false,
    );
    expect(triggerMatches({ ...moved, fromColumnId: "todo" }, subject())).toBe(
      true,
    );
    expect(triggerMatches({ ...moved, fromColumnId: "done" }, subject())).toBe(
      false,
    );
  });

  it("does not treat a status change within one column as a move", () => {
    const moved = { kind: "event", event: "task.moved" } as const;
    expect(
      triggerMatches(moved, subject({ fromColumnId: "a", toColumnId: "a" })),
    ).toBe(false);
  });

  it("only fires unfiltered move rules when columns are unknown", () => {
    const unknown = subject({ fromColumnId: undefined, toColumnId: undefined });
    const moved = { kind: "event", event: "task.moved" } as const;
    expect(triggerMatches(moved, unknown)).toBe(true);
    expect(triggerMatches({ ...moved, toColumnId: "done" }, unknown)).toBe(
      false,
    );
  });

  it("leaves integration and non-event triggers to their own paths", () => {
    expect(
      triggerMatches(
        {
          kind: "event",
          event: "integration",
          integrationType: "github",
          eventType: "pull_request_merged",
        },
        subject(),
      ),
    ).toBe(false);
    expect(triggerMatches({ kind: "manual_card" }, subject())).toBe(false);
  });
});
