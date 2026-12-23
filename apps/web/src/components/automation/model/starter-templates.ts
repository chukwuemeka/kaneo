import type {
  AutomationAction,
  AutomationCondition,
  AutomationKind,
  AutomationTrigger,
} from "@/fetchers/automation/types";
import type { AutomationDraft } from "./automation-draft";
import type { Translate } from "./describe-automation";

type TemplateContext = {
  t: Translate;
  // Connected repository providers, e.g. "github".
  providers: string[];
};

export type StarterTemplate = {
  id: string;
  kind: AutomationKind;
  // Key under settings:automations.templates.
  titleKey: string;
  needsRepository?: boolean;
  build: (ctx: TemplateContext) => AutomationDraft;
};

const content = (ctx: TemplateContext, key: string) =>
  ctx.t(`settings:automations.templates.content.${key}`);

function draft(
  trigger: AutomationTrigger,
  actions: AutomationAction[],
  conditions: AutomationCondition[] = [],
  name = "",
): AutomationDraft {
  return { name, trigger, conditions, actions };
}

const noFlags = { originator: false, mentioned: false, userIds: [] };
const assignee = { assignee: true, ...noFlags };
const nobody = { assignee: false, ...noFlags };
const finalColumn: AutomationCondition = {
  type: "column_is_final",
  value: true,
};

// Static starting points. Values only the project can supply (a column, a
// label, members, a channel) are left blank so the builder highlights them.
export const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    id: "doneUnassign",
    kind: "event",
    titleKey: "doneUnassign",
    build: () =>
      draft(
        { kind: "event", event: "task.moved" },
        [{ type: "unassign" }],
        [finalColumn],
      ),
  },
  {
    id: "doneRemoveLabel",
    kind: "event",
    titleKey: "doneRemoveLabel",
    build: () =>
      draft(
        { kind: "event", event: "task.moved" },
        [{ type: "remove_label", labelId: "" }],
        [finalColumn],
      ),
  },
  {
    id: "createdAssignCreator",
    kind: "event",
    titleKey: "createdAssignCreator",
    build: () =>
      draft({ kind: "event", event: "task.created" }, [
        { type: "set_assignee", assignee: { kind: "actor" } },
      ]),
  },
  {
    id: "urgentNotify",
    kind: "event",
    titleKey: "urgentNotify",
    build: (ctx) =>
      draft(
        { kind: "event", event: "task.priority_changed" },
        [
          {
            type: "notify_members",
            recipients: nobody,
            messageTemplate: content(ctx, "urgentMessage"),
          },
        ],
        [{ type: "priority_is", priorities: ["urgent"] }],
      ),
  },
  {
    id: "commentNotifyAssignee",
    kind: "event",
    titleKey: "commentNotifyAssignee",
    build: (ctx) =>
      draft(
        { kind: "event", event: "comment.created" },
        [
          {
            type: "notify_members",
            recipients: assignee,
            messageTemplate: content(ctx, "commentMessage"),
          },
        ],
        [{ type: "not_triggered_by_automation" }],
      ),
  },
  {
    id: "prMergedMove",
    kind: "event",
    titleKey: "prMergedMove",
    needsRepository: true,
    build: (ctx) =>
      draft(
        {
          kind: "event",
          event: "integration",
          integrationType: ctx.providers[0] ?? "",
          eventType: "pr_merged",
        },
        [{ type: "move_to_column", columnId: "" }],
      ),
  },
  {
    id: "buttonStart",
    kind: "manual_card",
    titleKey: "buttonStart",
    build: (ctx) =>
      draft(
        { kind: "manual_card" },
        [
          { type: "move_to_column", columnId: "" },
          { type: "set_assignee", assignee: { kind: "actor" } },
        ],
        [],
        content(ctx, "startLabel"),
      ),
  },
  {
    id: "buttonDone",
    kind: "manual_card",
    titleKey: "buttonDone",
    build: (ctx) =>
      draft(
        { kind: "manual_card" },
        [{ type: "move_to_column", columnId: "" }, { type: "unassign" }],
        [],
        content(ctx, "doneLabel"),
      ),
  },
  {
    id: "buttonEscalate",
    kind: "manual_card",
    titleKey: "buttonEscalate",
    build: (ctx) =>
      draft(
        { kind: "manual_card" },
        [
          { type: "set_priority", priority: "urgent" },
          { type: "add_label", labelId: "" },
          {
            type: "notify_members",
            recipients: nobody,
            messageTemplate: content(ctx, "escalateMessage"),
          },
        ],
        [],
        content(ctx, "escalateLabel"),
      ),
  },
  {
    id: "boardSortDue",
    kind: "manual_board",
    titleKey: "boardSortDue",
    build: (ctx) =>
      draft(
        { kind: "manual_board" },
        [{ type: "sort_column", by: "due_date", direction: "asc" }],
        [],
        ctx.t("settings:automations.templates.boardSortDue"),
      ),
  },
  {
    id: "boardSortPriority",
    kind: "manual_board",
    titleKey: "boardSortPriority",
    build: (ctx) =>
      draft(
        { kind: "manual_board" },
        [{ type: "sort_column", by: "priority", direction: "desc" }],
        [],
        ctx.t("settings:automations.templates.boardSortPriority"),
      ),
  },
  {
    id: "dueSoonNotify",
    kind: "due_relative",
    titleKey: "dueSoonNotify",
    build: (ctx) =>
      draft({ kind: "due_relative", offset: "-2d" }, [
        {
          type: "notify_members",
          recipients: assignee,
          messageTemplate: content(ctx, "dueSoonMessage"),
        },
      ]),
  },
  {
    id: "overdueEscalate",
    kind: "due_relative",
    titleKey: "overdueEscalate",
    build: (ctx) =>
      draft(
        { kind: "due_relative", offset: "+1d" },
        [
          { type: "set_priority", priority: "high" },
          { type: "add_comment", template: content(ctx, "overdueComment") },
        ],
        [{ type: "column_is_final", value: false }],
      ),
  },
  {
    id: "dueTodayChat",
    kind: "due_relative",
    titleKey: "dueTodayChat",
    build: (ctx) =>
      draft({ kind: "due_relative", offset: "+0d" }, [
        {
          type: "post_to_channel",
          integrationId: "",
          messageTemplate: content(ctx, "dueTodayMessage"),
        },
      ]),
  },
];

export function templatesFor(kind: AutomationKind, providers: string[]) {
  return STARTER_TEMPLATES.filter(
    (template) =>
      template.kind === kind &&
      (!template.needsRepository || providers.length > 0),
  );
}
