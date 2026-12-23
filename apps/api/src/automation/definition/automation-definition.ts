import { z } from "../../openapi";
import { actionsSchema } from "./actions";
import { conditionsSchema } from "./conditions";
import { ACTION_REGISTRY, CONDITION_REGISTRY } from "./registry";
import { triggerSchema } from "./triggers";

const LEFT_ALLOWED_ACTIONS: ReadonlySet<string> = new Set([
  "add_comment",
  "notify_members",
  "send_email",
  "post_to_channel",
  "call_webhook",
]);

// Scoped to the rule's own project, which the task no longer belongs to.
const LEFT_BLOCKED_CONDITIONS: ReadonlySet<string> = new Set([
  "column_is",
  "column_is_not",
  "column_is_final",
  "custom_field_equals",
  "custom_field_is_empty",
]);

// Validates the jsonb columns of an automation together, so a trigger,
// its conditions and its actions always agree on the automation kind.
export const automationDefinitionSchema = z
  .object({
    trigger: triggerSchema,
    conditions: conditionsSchema.default([]),
    actions: actionsSchema,
  })
  .superRefine((definition, ctx) => {
    const kind = definition.trigger.kind;

    const lastIndex = definition.actions.length - 1;
    let seenMoveToProject = false;

    definition.actions.forEach((action, index) => {
      if (action.type === "move_to_project") {
        if (seenMoveToProject) {
          ctx.addIssue({
            code: "custom",
            path: ["actions", index, "type"],
            message: "Only one move_to_project action is allowed.",
          });
        }
        seenMoveToProject = true;
        if (index !== lastIndex) {
          ctx.addIssue({
            code: "custom",
            path: ["actions", index, "type"],
            message: "move_to_project must be the last action.",
          });
        }
      }
      if (!ACTION_REGISTRY[action.type].kinds.includes(kind)) {
        ctx.addIssue({
          code: "custom",
          path: ["actions", index, "type"],
          message: `${action.type} is not available for ${kind} automations.`,
        });
      }
      if (action.type === "add_members") {
        if (action.users.length === 0 && !action.actor && !action.originator) {
          ctx.addIssue({
            code: "custom",
            path: ["actions", index, "users"],
            message: "Choose at least one member, the actor or the originator.",
          });
        }
        if (action.actor && kind === "due_relative") {
          ctx.addIssue({
            code: "custom",
            path: ["actions", index, "actor"],
            message: "Due-date automations have no actor to add.",
          });
        }
      }
      if (
        action.type === "set_assignee" &&
        action.assignee.kind === "actor" &&
        kind === "due_relative"
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["actions", index, "assignee"],
          message: "Due-date automations have no actor to assign.",
        });
      }
    });

    // A task that left the project is already in another one when the rule
    // runs, so only actions and conditions that don't touch it are safe.
    if (
      definition.trigger.kind === "event" &&
      definition.trigger.event === "task.project_changed" &&
      definition.trigger.direction === "left"
    ) {
      definition.actions.forEach((action, index) => {
        if (!LEFT_ALLOWED_ACTIONS.has(action.type))
          ctx.addIssue({
            code: "custom",
            path: ["actions", index, "type"],
            message: `${action.type} can't run once a task has left the project.`,
          });
      });
      definition.conditions.forEach((condition, index) => {
        if (LEFT_BLOCKED_CONDITIONS.has(condition.type))
          ctx.addIssue({
            code: "custom",
            path: ["conditions", index, "type"],
            message: `${condition.type} can't be checked once a task has left the project.`,
          });
      });
    }

    definition.conditions.forEach((condition, index) => {
      if (CONDITION_REGISTRY[condition.type].eventOnly && kind !== "event") {
        ctx.addIssue({
          code: "custom",
          path: ["conditions", index, "type"],
          message: `${condition.type} is only available for event automations.`,
        });
      }
    });
  });

export type AutomationDefinition = z.infer<typeof automationDefinitionSchema>;
