import type { AutomationDefinition } from "../definition";

// Every ID an automation definition points at, grouped by what it must
// belong to. Validation checks each group against the rule's project or
// workspace so a rule can never reach into another tenant.
export type AutomationReferences = {
  columnIds: Set<string>;
  labelIds: Set<string>;
  fieldIds: Set<string>;
  // Fields a sort reads, which must also be number fields.
  numberFieldIds: Set<string>;
  userIds: Set<string>;
  projectIds: Set<string>;
  integrationIds: Set<string>;
  // columnId -> projectId for a move's target column. Kept apart from
  // columnIds, which is checked against the rule's own project.
  targetColumns: Map<string, string>;
};

export function collectReferences(
  definition: AutomationDefinition,
): AutomationReferences {
  const refs: AutomationReferences = {
    columnIds: new Set(),
    labelIds: new Set(),
    fieldIds: new Set(),
    numberFieldIds: new Set(),
    userIds: new Set(),
    projectIds: new Set(),
    integrationIds: new Set(),
    targetColumns: new Map(),
  };
  const add = (set: Set<string>, id: string | undefined) => {
    if (id) set.add(id);
  };

  const { trigger } = definition;
  if (trigger.kind === "event" && trigger.event === "task.moved") {
    add(refs.columnIds, trigger.fromColumnId);
    add(refs.columnIds, trigger.toColumnId);
  }
  if (trigger.kind === "event" && trigger.event === "task.project_changed") {
    add(refs.projectIds, trigger.otherProjectId);
  }

  for (const condition of definition.conditions) {
    switch (condition.type) {
      case "column_is":
      case "column_is_not":
        for (const id of condition.columnIds) add(refs.columnIds, id);
        break;
      case "has_label":
      case "lacks_label":
        add(refs.labelIds, condition.labelId);
        break;
      case "custom_field_equals":
      case "custom_field_is_empty":
        add(refs.fieldIds, condition.fieldId);
        break;
      case "assignee_is":
      case "triggered_by_user":
        for (const id of condition.userIds) add(refs.userIds, id);
        break;
    }
  }

  for (const action of definition.actions) {
    switch (action.type) {
      case "move_to_column":
        add(refs.columnIds, action.columnId);
        break;
      case "sort_column":
        add(refs.columnIds, action.columnId);
        add(refs.fieldIds, action.fieldId);
        if (action.by === "custom_field")
          add(refs.numberFieldIds, action.fieldId);
        break;
      case "add_label":
      case "remove_label":
        add(refs.labelIds, action.labelId);
        break;
      case "set_custom_field":
        add(refs.fieldIds, action.fieldId);
        break;
      case "add_members":
        for (const id of action.users) add(refs.userIds, id);
        break;
      case "set_assignee":
        if (action.assignee.kind === "user")
          add(refs.userIds, action.assignee.userId);
        break;
      case "notify_members":
      case "send_email":
        for (const id of action.recipients.userIds) add(refs.userIds, id);
        break;
      case "create_linked_task":
        add(refs.projectIds, action.targetProjectId);
        break;
      case "copy_to_project":
        add(refs.projectIds, action.projectId);
        if (action.columnId)
          refs.targetColumns.set(action.columnId, action.projectId);
        break;
      case "move_to_project":
        add(refs.projectIds, action.targetProjectId);
        if (action.targetColumnId)
          refs.targetColumns.set(action.targetColumnId, action.targetProjectId);
        break;
      case "post_to_channel":
        add(refs.integrationIds, action.integrationId);
        break;
    }
  }

  return refs;
}
