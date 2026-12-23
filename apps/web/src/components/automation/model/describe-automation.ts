import type {
  AutomationAction,
  AutomationCondition,
  AutomationTrigger,
} from "@/fetchers/automation/types";
import { ACTION_KEYS, CONDITION_KEYS, TRIGGER_KEYS } from "./label-keys";
import { parseOffset } from "./relative-offset";

export type Translate = (
  key: string,
  options?: Record<string, unknown>,
) => string;

export type ReferenceKind =
  | "column"
  | "label"
  | "member"
  | "field"
  | "channel"
  | "project"
  // A column of a move's target project, not of the rule's own project.
  | "targetColumn";

// Resolves an id to its display name; undefined means it no longer exists.
export type ReferenceLookup = (
  kind: ReferenceKind,
  id: string,
) => string | undefined;

export type DescribeContext = {
  t: Translate;
  lookup: ReferenceLookup;
  locale: string;
};

type Definition = {
  trigger: AutomationTrigger;
  conditions: AutomationCondition[];
  actions: AutomationAction[];
};

const NS = "settings:automations";
const PLACEHOLDER = "…";
const UNIT_KEYS = { m: "minutes", h: "hours", d: "days", w: "weeks" } as const;

function name(ctx: DescribeContext, kind: ReferenceKind, id?: string) {
  if (!id) return PLACEHOLDER;
  return (
    ctx.lookup(kind, id) ??
    ctx.t(`${NS}.row.missingReference`, {
      thing: ctx.t(
        `${NS}.references.${kind === "targetColumn" ? "column" : kind}`,
      ),
    })
  );
}

function list(ctx: DescribeContext, values: string[], disjunction = false) {
  if (values.length === 0) return PLACEHOLDER;
  return new Intl.ListFormat(ctx.locale, {
    type: disjunction ? "disjunction" : "conjunction",
  }).format(values);
}

function priority(ctx: DescribeContext, value: string) {
  return ctx.t(`tasks:priority.${value}`);
}

function offsetText(ctx: DescribeContext, offset: string, base: string) {
  const parsed = parseOffset(offset);
  if (!parsed) return PLACEHOLDER;
  return ctx.t(`${NS}.triggers.offset`, {
    count: parsed.amount,
    unit: ctx.t(`${NS}.triggers.units.${UNIT_KEYS[parsed.unit]}`, {
      count: parsed.amount,
    }),
    direction: ctx.t(`${NS}.triggers.${parsed.direction}`),
    base,
  });
}

export function describeTrigger(
  trigger: AutomationTrigger,
  ctx: DescribeContext,
) {
  if (trigger.kind === "due_relative") {
    return offsetText(ctx, trigger.offset, ctx.t(`${NS}.triggers.dueDate`));
  }
  if (trigger.kind !== "event") return "";
  if (trigger.event === "integration") {
    return ctx.t(`${NS}.triggers.integration`, {
      event: ctx.t(`${NS}.triggers.integrationEvents.${trigger.eventType}`, {
        defaultValue: trigger.eventType,
      }),
      provider: ctx.t(`${NS}.triggers.providers.${trigger.integrationType}`, {
        defaultValue: trigger.integrationType,
      }),
    });
  }
  if (trigger.event === "task.project_changed") {
    const arrived = trigger.direction === "arrived";
    if (!trigger.otherProjectId) {
      return ctx.t(
        `${NS}.triggers.${arrived ? "projectArrived" : "projectLeft"}`,
      );
    }
    return ctx.t(
      `${NS}.triggers.${arrived ? "projectArrivedFrom" : "projectLeftTo"}`,
      { project: name(ctx, "project", trigger.otherProjectId) },
    );
  }
  const text = ctx.t(TRIGGER_KEYS[trigger.event]);
  if (trigger.event !== "task.moved") return text;
  const parts = [text];
  if (trigger.toColumnId) {
    parts.push(
      ctx.t(`${NS}.triggers.movedTo`),
      name(ctx, "column", trigger.toColumnId),
    );
  }
  if (trigger.fromColumnId) {
    parts.push(
      ctx.t(`${NS}.triggers.movedFrom`),
      name(ctx, "column", trigger.fromColumnId),
    );
  }
  return parts.join(" ");
}

// In the "if …" clause, verb phrases ("is unassigned") read after "it" and
// noun phrases ("priority is") after "its".
const CONDITION_SUBJECT: Partial<
  Record<AutomationCondition["type"], "it" | "its">
> = {
  column_is: "its",
  column_is_not: "its",
  assignee_is: "its",
  priority_is: "its",
  custom_field_equals: "its",
  custom_field_is_empty: "its",
  column_is_final: "it",
  has_label: "it",
  lacks_label: "it",
  is_unassigned: "it",
  due_date_is_set: "it",
  due_date_overdue: "it",
  due_date_within: "it",
};

function conditionClause(condition: AutomationCondition, ctx: DescribeContext) {
  const text = describeCondition(condition, ctx);
  const subject = CONDITION_SUBJECT[condition.type];
  return subject ? `${ctx.t(`${NS}.sentence.${subject}`)} ${text}` : text;
}

export function describeCondition(
  condition: AutomationCondition,
  ctx: DescribeContext,
) {
  const label = ctx.t(CONDITION_KEYS[condition.type]);
  switch (condition.type) {
    case "column_is":
    case "column_is_not":
      return `${label} ${list(
        ctx,
        condition.columnIds.map((id) => name(ctx, "column", id)),
        true,
      )}`;
    case "column_is_final":
      return ctx.t(
        condition.value
          ? CONDITION_KEYS.column_is_final
          : `${NS}.conditions.notInFinalColumn`,
      );
    case "has_label":
    case "lacks_label":
      return `${label} ${name(ctx, "label", condition.labelId)}`;
    case "assignee_is":
    case "triggered_by_user":
      return `${label} ${list(
        ctx,
        condition.userIds.map((id) => name(ctx, "member", id)),
        true,
      )}`;
    case "priority_is":
      return `${label} ${list(
        ctx,
        condition.priorities.map((value) => priority(ctx, value)),
        true,
      )}`;
    case "due_date_within":
      return ctx.t(`${NS}.conditions.dueWithin`, { count: condition.days });
    case "custom_field_equals":
      return `${ctx.t(`${NS}.conditions.customFieldEquals`, {
        field: name(ctx, "field", condition.fieldId),
      })} ${condition.value || PLACEHOLDER}`;
    case "custom_field_is_empty":
      return ctx.t(`${NS}.conditions.customFieldEmpty`, {
        field: name(ctx, "field", condition.fieldId),
      });
    default:
      return label;
  }
}

function recipients(
  ctx: DescribeContext,
  value: {
    assignee: boolean;
    originator?: boolean;
    mentioned?: boolean;
    userIds: string[];
  },
) {
  const names = [
    ...(value.assignee ? [ctx.t(`${NS}.actions.recipients.assignee`)] : []),
    ...(value.originator ? [ctx.t(`${NS}.actions.recipients.originator`)] : []),
    ...(value.mentioned
      ? [ctx.t(`${NS}.actions.recipients.mentionedShort`)]
      : []),
    ...value.userIds.map((id) => name(ctx, "member", id)),
  ];
  return list(ctx, names);
}

export function describeAction(action: AutomationAction, ctx: DescribeContext) {
  const label = ctx.t(ACTION_KEYS[action.type]);
  switch (action.type) {
    case "move_to_column":
      return `${label} ${name(ctx, "column", action.columnId)}`;
    case "move_to_project": {
      const project = `${label} ${name(ctx, "project", action.targetProjectId)}`;
      return action.targetColumnId
        ? `${project} › ${name(ctx, "targetColumn", action.targetColumnId)}`
        : project;
    }
    case "copy_to_project": {
      const project = `${label} ${name(ctx, "project", action.projectId)}`;
      return action.columnId
        ? `${project} › ${name(ctx, "targetColumn", action.columnId)}`
        : project;
    }
    case "set_assignee":
      return `${label} ${
        action.assignee.kind === "actor"
          ? ctx.t(`${NS}.actions.assignToActor`)
          : name(ctx, "member", action.assignee.userId)
      }`;
    case "add_members": {
      const who = list(ctx, [
        ...action.users.map((id) => name(ctx, "member", id)),
        ...(action.originator
          ? [ctx.t(`${NS}.actions.recipients.originator`)]
          : []),
        ...(action.actor ? [ctx.t(`${NS}.actions.addMembersActor`)] : []),
      ]);
      return ctx.t(`${NS}.actions.addMembersSentence`, { who });
    }
    case "set_priority":
      return `${label} ${priority(ctx, action.priority)}`;
    case "set_due_date":
      return `${label} ${
        action.due.mode === "absolute"
          ? action.due.date
            ? new Date(action.due.date).toLocaleDateString(ctx.locale)
            : PLACEHOLDER
          : offsetText(
              ctx,
              action.due.offset,
              ctx.t(
                action.due.from === "due_date"
                  ? `${NS}.triggers.dueDate`
                  : `${NS}.actions.now`,
              ),
            )
      }`;
    case "add_label":
    case "remove_label":
      return `${label} ${name(ctx, "label", action.labelId)}`;
    case "set_custom_field":
      return `${ctx.t(`${NS}.actions.setCustomField`, {
        field: name(ctx, "field", action.fieldId),
      })} ${action.value || ctx.t(`${NS}.actions.emptyValue`)}`;
    case "create_linked_task":
      return action.targetProjectId
        ? `${label} ${ctx.t(`${NS}.actions.inProject`, {
            project: name(ctx, "project", action.targetProjectId),
          })}`
        : label;
    case "log_time":
      return `${label} ${ctx.t(`${NS}.actions.minutes`, {
        count: action.durationMinutes,
      })}`;
    case "notify_members":
    case "send_email":
      return `${label} ${recipients(ctx, action.recipients)}`;
    case "post_to_channel":
      return `${label} ${name(ctx, "channel", action.integrationId)}`;
    case "place_in_column":
      return ctx.t(`${NS}.actions.placeIn.${action.placement}`);
    case "sort_column": {
      const column = action.columnId
        ? name(ctx, "column", action.columnId)
        : ctx.t(`${NS}.actions.allColumns`);
      const by =
        action.by === "custom_field"
          ? ctx.t(`${NS}.actions.sortBy.customField`, {
              field: name(ctx, "field", action.fieldId),
            })
          : ctx.t(`${NS}.actions.sortBy.${SORT_KEYS[action.by]}`);
      return `${label} ${column} ${by}`;
    }
    default:
      return label;
  }
}

const SORT_KEYS = {
  due_date: "dueDate",
  priority: "priority",
  created_at: "createdAt",
  title: "title",
} as const;

function capitalize(text: string) {
  return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}

// The one-line sentence shown in the list and the builder preview. Buttons
// have no "When" clause: their label is shown beside the sentence.
export function describeAutomation(
  definition: Definition,
  ctx: DescribeContext,
) {
  const and = ` ${ctx.t(`${NS}.sentence.joinAnd`)} `;
  const parts: string[] = [];
  const trigger = describeTrigger(definition.trigger, ctx);
  if (definition.trigger.kind === "event") {
    parts.push(ctx.t(`${NS}.sentence.when`, { trigger }));
  } else if (trigger) {
    parts.push(trigger);
  }
  if (definition.conditions.length) {
    parts.push(
      ctx.t(`${NS}.sentence.if`, {
        conditions: definition.conditions
          .map((condition) => conditionClause(condition, ctx))
          .join(and),
      }),
    );
  }
  const actions = definition.actions
    .map((action) => describeAction(action, ctx))
    .join(and);
  if (actions) {
    parts.push(
      parts.length ? ctx.t(`${NS}.sentence.then`, { actions }) : actions,
    );
  }
  return capitalize(parts.join(", "));
}
