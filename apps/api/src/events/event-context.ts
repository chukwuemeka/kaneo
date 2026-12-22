import { AsyncLocalStorage } from "node:async_hooks";

// Set while an automation runs its actions. `chain` lists the automation ids
// that led here, outermost first, so nested runs can stop loops.
export type AutomationEventContext = {
  id: string;
  name: string;
  // The automation's kind, so activity can say "via button" or "rule".
  kind?: string;
  chain: readonly string[];
};

export const eventContext = new AsyncLocalStorage<{
  initiatorId: string;
  automation?: AutomationEventContext;
  // Set by board runs: per-task events skip their WebSocket message and the
  // run sends one project refresh instead.
  batchBroadcast?: boolean;
}>();
