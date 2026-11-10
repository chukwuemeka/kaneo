import { HTTPException } from "hono/http-exception";
import {
  type AutomationDefinition,
  automationDefinitionSchema,
} from "./definition";

// Runs the cross-field registry rules (action kinds, event-only conditions)
// that the request body schema cannot express on its own.
export function parseDefinition(input: unknown): AutomationDefinition {
  const result = automationDefinitionSchema.safeParse(input);
  if (!result.success) {
    const issue = result.error.issues[0];
    const path = issue?.path.join(".");
    throw new HTTPException(400, {
      message: path ? `${path}: ${issue?.message}` : "Invalid automation",
    });
  }
  assertIntegrationRuleSupported(result.data);
  return result.data;
}

// Until the event subscriber (WS-4) runs integration rules in full, forge
// sync only applies their column move. Reject anything it would ignore.
function assertIntegrationRuleSupported(definition: AutomationDefinition) {
  const { trigger } = definition;
  if (trigger.kind !== "event" || trigger.event !== "integration") return;
  if (definition.conditions.length > 0) {
    throw new HTTPException(400, {
      message: "Integration rules do not support conditions yet.",
    });
  }
  if (definition.actions.some((action) => action.type !== "move_to_column")) {
    throw new HTTPException(400, {
      message: "Integration rules only support move_to_column actions yet.",
    });
  }
}
