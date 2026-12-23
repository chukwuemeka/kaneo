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
  const manual = { kind: "manual_board", label: "Go" } as never;
  const describeActions = (actions: unknown[]) =>
    describeAutomation(
      { trigger: manual, conditions: [], actions: actions as never },
      ctx,
    );

  it("describes placement and sorting by title", () => {
    expect(
      describeActions([{ type: "place_in_column", placement: "top" }]),
    ).toContain("Place it at the top of the list");
    expect(
      describeActions([{ type: "place_in_column", placement: "bottom" }]),
    ).toContain("Place it at the bottom of the list");
    expect(
      describeActions([{ type: "sort_column", by: "title", direction: "asc" }]),
    ).toContain("by title");
  });

  it("describes who gets added as members", () => {
    expect(
      describeActions([
        {
          type: "add_members",
          users: ["ada"],
          originator: true,
          actor: true,
        },
      ]),
    ).toContain(
      "Add Ada, the task creator, and the person who triggered it as members",
    );
  });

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
      "When a task moves to a column to Done, if its priority is Urgent or High and it has label Bug, then unassign everyone and add a comment",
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
                originator: false,
                mentioned: false,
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

  it("describes the creator and mentioned recipients in any combination", () => {
    const describeRecipients = (
      recipients: Record<string, unknown>,
      event = "comment.created",
    ) =>
      describeAutomation(
        {
          trigger: { kind: "event", event },
          conditions: [],
          actions: [
            {
              type: "notify_members",
              recipients: {
                assignee: false,
                originator: false,
                mentioned: false,
                userIds: [],
                ...recipients,
              },
              messageTemplate: "x",
            },
          ],
        } as never,
        ctx,
      );
    expect(describeRecipients({ originator: true })).toMatch(
      /notify the task creator$/,
    );
    expect(describeRecipients({ mentioned: true })).toMatch(
      /notify people mentioned$/,
    );
    expect(describeRecipients({ originator: true, mentioned: true })).toMatch(
      /notify the task creator and people mentioned$/,
    );
    expect(
      describeRecipients({ assignee: true, originator: true, mentioned: true }),
    ).toMatch(/notify the assignee, the task creator, and people mentioned$/);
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

describe("move_to_project sentence", () => {
  const sentence = (
    action: { targetProjectId: string; targetColumnId?: string },
    lookup: DescribeContext["lookup"],
  ) =>
    describeAutomation(
      {
        trigger: { kind: "manual_card" },
        conditions: [],
        actions: [{ type: "move_to_project", ...action }],
      },
      { ...ctx, lookup },
    );
  const lookup: DescribeContext["lookup"] = (kind, id) =>
    ({ project: { p1: "Website" }, targetColumn: { c1: "Backlog" } })[
      kind as "project" | "targetColumn"
    ]?.[id as "p1"];

  it("names the project, and the column when set", () => {
    expect(sentence({ targetProjectId: "p1" }, lookup)).toBe(
      "Move to another project Website",
    );
    expect(
      sentence({ targetProjectId: "p1", targetColumnId: "c1" }, lookup),
    ).toBe("Move to another project Website › Backlog");
  });

  it("flags a deleted target column as a missing column", () => {
    expect(
      sentence({ targetProjectId: "p1", targetColumnId: "gone" }, (kind, id) =>
        kind === "targetColumn" ? undefined : lookup(kind, id),
      ),
    ).toBe("Move to another project Website › Missing column");
  });

  it("flags a deleted project and shows … while the column loads", () => {
    expect(sentence({ targetProjectId: "gone" }, lookup)).toBe(
      "Move to another project Missing project",
    );
    expect(
      sentence({ targetProjectId: "p1", targetColumnId: "c1" }, (kind, id) =>
        kind === "targetColumn" ? "…" : lookup(kind, id),
      ),
    ).toBe("Move to another project Website › …");
  });
});

describe("create_linked_task sentence", () => {
  const sentence = (targetProjectId: string | undefined, found = true) =>
    describeAutomation(
      {
        trigger: { kind: "manual_card" },
        conditions: [],
        actions: [
          {
            type: "create_linked_task",
            titleTemplate: "Follow up",
            relationType: "related",
            targetProjectId,
          },
        ],
      },
      { ...ctx, lookup: () => (found ? "Website" : undefined) },
    );

  it("is unchanged without a target project", () => {
    expect(sentence(undefined)).toBe("Create a linked task");
  });

  it("names the target project", () => {
    expect(sentence("p1")).toBe("Create a linked task in Website");
  });

  it("flags a deleted target project", () => {
    expect(sentence("gone", false)).toBe(
      "Create a linked task in Missing project",
    );
  });
});

describe("project change triggers", () => {
  const sentence = (
    trigger: Parameters<typeof describeAutomation>[0]["trigger"],
  ) =>
    describeAutomation(
      { trigger, conditions: [], actions: [{ type: "unassign" }] },
      ctx,
    );
  const base = { kind: "event", event: "task.project_changed" } as const;

  it("describes all four trigger sentences", () => {
    expect(sentence({ ...base, direction: "arrived" })).toBe(
      "When a task arrives from another project, then unassign everyone",
    );
    expect(sentence({ ...base, direction: "left" })).toBe(
      "When a task moves to another project, then unassign everyone",
    );
    expect(
      sentence({ ...base, direction: "arrived", otherProjectId: "bug" }),
    ).toBe("When a task arrives from Bug, then unassign everyone");
    expect(
      sentence({ ...base, direction: "left", otherProjectId: "bug" }),
    ).toBe("When a task moves to Bug, then unassign everyone");
  });

  it("names a deleted project as missing", () => {
    expect(
      sentence({ ...base, direction: "left", otherProjectId: "gone" }),
    ).toBe("When a task moves to Missing project, then unassign everyone");
  });
});

describe("copy_to_project sentence", () => {
  const lookup: DescribeContext["lookup"] = (kind, id) =>
    ({ project: { p1: "Website" }, targetColumn: { c1: "Backlog" } })[
      kind as "project" | "targetColumn"
    ]?.[id as "p1"];
  const sentence = (action: { projectId: string; columnId?: string }) =>
    describeAutomation(
      {
        trigger: { kind: "manual_card" },
        conditions: [],
        actions: [{ type: "copy_to_project", ...action }],
      },
      { ...ctx, lookup },
    );

  it("names the project, and the column when set", () => {
    expect(sentence({ projectId: "p1" })).toBe("Copy to project Website");
    expect(sentence({ projectId: "p1", columnId: "c1" })).toBe(
      "Copy to project Website › Backlog",
    );
  });
});
