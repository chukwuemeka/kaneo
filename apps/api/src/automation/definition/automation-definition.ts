import { z } from "../../openapi";
import { actionsSchema } from "./actions";
import { conditionsSchema } from "./conditions";
import { ACTION_REGISTRY, CONDITION_REGISTRY } from "./registry";
import { triggerSchema } from "./triggers";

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
