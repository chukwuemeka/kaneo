import type {
  AutomationAction,
  AutomationCondition,
  AutomationTrigger,
} from "@/fetchers/automation/types";
import type { ReferenceKind } from "./describe-automation";

type Definition = {
  trigger: AutomationTrigger;
  conditions: AutomationCondition[];
  actions: AutomationAction[];
};

const CONDITION_KINDS: Partial<
  Record<AutomationCondition["type"], ReferenceKind>
> = {
  column_is: "column",
  column_is_not: "column",
  has_label: "label",
  lacks_label: "label",
  assignee_is: "member",
  triggered_by_user: "member",
  custom_field_equals: "field",
  custom_field_is_empty: "field",
};

const ACTION_KINDS: Partial<Record<AutomationAction["type"], ReferenceKind>> = {
  move_to_column: "column",
  move_to_project: "project",
  copy_to_project: "project",
  set_assignee: "member",
  add_members: "member",
  add_label: "label",
  remove_label: "label",
  set_custom_field: "field",
  notify_members: "member",
  send_email: "member",
  post_to_channel: "channel",
};

// The project whose columns name a move or copy target column, if the
// sentence shows one. At most one move is allowed per rule; with several
// targets the first one's columns are the ones loaded.
export function moveTargetProjectId(definition: Definition) {
  for (const action of definition.actions) {
    if (
      action.type === "copy_to_project" &&
      action.columnId &&
      action.projectId
    )
      return action.projectId;
    if (
      action.type === "move_to_project" &&
      action.targetColumnId &&
      action.targetProjectId
    ) {
      return action.targetProjectId;
    }
  }
  return undefined;
}

// The reference lists a sentence needs, so only those get loaded.
export function referenceKinds(definition: Definition): Set<ReferenceKind> {
  const kinds = new Set<ReferenceKind>();
  const { trigger } = definition;
  if (trigger.kind === "event" && trigger.event === "task.moved") {
    if (trigger.toColumnId || trigger.fromColumnId) kinds.add("column");
  }
  if (trigger.kind === "event" && trigger.event === "task.project_changed") {
    if (trigger.otherProjectId) kinds.add("project");
  }
  for (const condition of definition.conditions) {
    const kind = CONDITION_KINDS[condition.type];
    if (kind) kinds.add(kind);
  }
  for (const action of definition.actions) {
    const kind = ACTION_KINDS[action.type];
    if (kind) kinds.add(kind);
    if (action.type === "create_linked_task" && action.targetProjectId) {
      kinds.add("project");
    }
    if (action.type === "sort_column") {
      if (action.columnId) kinds.add("column");
      if (action.fieldId) kinds.add("field");
    }
  }
  if (moveTargetProjectId(definition)) kinds.add("targetColumn");
  return kinds;
}
