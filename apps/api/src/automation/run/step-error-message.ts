import { HTTPException } from "hono/http-exception";
import { AutomationStepError } from "./types";

/**
 * Message stored in the run log. Expected failures (a controller's
 * HTTPException or our own step errors) explain themselves; anything else
 * may carry internals, so it is logged on the server and summarized.
 */
export function stepErrorMessage(error: unknown): string {
  if (error instanceof AutomationStepError || error instanceof HTTPException)
    return error.message;
  console.error("Automation step failed:", error);
  return "Something went wrong running this step";
}
