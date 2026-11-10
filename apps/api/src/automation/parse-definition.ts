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
  return result.data;
}
