import enUS from "@i18n/en-US.json";
import { describe, expect, it } from "vite-plus/test";
import {
  type DescribeContext,
  describeAutomation,
} from "./describe-automation";

// A tiny en-US translator: namespace lookup, _one/_other and {{values}}.
function t(key: string, options: Record<string, unknown> = {}) {
  const [ns, path] = key.split(":") as [string, string];
  const read = (suffix = "") =>
    `${path}${suffix}`
      .split(".")
      .reduce<unknown>(
        (node, part) => (node as Record<string, unknown> | undefined)?.[part],
        (enUS as Record<string, unknown>)[ns],
      );
  const count = options.count as number | undefined;
  const text =
    (count !== undefined && read(count === 1 ? "_one" : "_other")) ||
    read() ||
    options.defaultValue ||
    key;
  return String(text).replace(/\{\{(\w+)\}\}/g, (_, name) =>
    String(options[name] ?? ""),
  );
}

const names: Record<string, string> = {
  done: "Done",
  review: "In review",
  bug: "Bug",
  ada: "Ada",
};
const ctx: DescribeContext = {
  t,
  lookup: (_kind, id) => names[id],
  locale: "en-US",
};

describe("describeAutomation", () => {
  it("reads an event rule as one sentence", () => {
    expect(
      describeAutomation(
        {
          trigger: { kind: "event", event: "task.moved", toColumnId: "done" },
          conditions: [
            { type: "priority_is", priorities: ["urgent", "high"] },
            { type: "has_label", labelId: "bug" },
          ],
          actions: [
            { type: "unassign" },
            { type: "add_comment", template: "x" },
          ],
        },
        ctx,
      ),
    ).toBe(
      "When a task is moved to Done, if its priority is Urgent or High and it has label Bug, then unassign everyone and add a comment",
    );
  });

  it("leads with the actions for buttons", () => {
    expect(
      describeAutomation(
        {
          trigger: { kind: "manual_card" },
          conditions: [],
          actions: [
            { type: "move_to_column", columnId: "review" },
            { type: "set_assignee", assignee: { kind: "actor" } },
          ],
        },
        ctx,
      ),
    ).toBe("Move to In review and assign to whoever triggered it");
  });

  it("describes due offsets and flags missing references", () => {
    expect(
      describeAutomation(
        {
          trigger: { kind: "due_relative", offset: "-2d" },
          conditions: [{ type: "column_is_final", value: false }],
          actions: [
            {
              type: "notify_members",
              recipients: {
                assignee: true,
                userIds: ["gone"],
              },
              messageTemplate: "x",
            },
          ],
        },
        ctx,
      ),
    ).toBe(
      "2 days before the due date, if it is not in a final column, then notify the assignee and Missing member",
    );
  });

  it("uses singular units and reads unassigned as a clause", () => {
    expect(
      describeAutomation(
        {
          trigger: { kind: "due_relative", offset: "-1d" },
          conditions: [
            { type: "is_unassigned" },
            { type: "due_date_within", days: 1 },
          ],
          actions: [{ type: "unassign" }],
        },
        ctx,
      ),
    ).toBe(
      "1 day before the due date, if it is unassigned and it is due within 1 day, then unassign everyone",
    );
  });

  it("names repository events", () => {
    expect(
      describeAutomation(
        {
          trigger: {
            kind: "event",
            event: "integration",
            integrationType: "github",
            eventType: "pr_merged",
          },
          conditions: [],
          actions: [{ type: "move_to_column", columnId: "" }],
        },
        ctx,
      ),
    ).toBe("When a pull request is merged (GitHub), then move to …");
  });
});
