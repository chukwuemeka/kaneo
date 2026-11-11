import { publishEvent } from "../events";

// In-process only (no WebSocket fan-out): lets the event subscriber drop its
// cached rules for the project after any create, update, delete or reorder.
export function publishAutomationChanged(projectId: string) {
  return publishEvent("automation.changed", { projectId });
}
