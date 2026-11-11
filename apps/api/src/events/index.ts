import { AsyncLocalStorage } from "node:async_hooks";
import { EventEmitter } from "node:events";

const EVENTS = new EventEmitter();
EVENTS.setMaxListeners(100);

// Set while an automation runs its actions. `chain` lists the automation ids
// that led here, outermost first, so nested runs can stop loops.
export type AutomationEventContext = {
  id: string;
  name: string;
  chain: readonly string[];
};

export const eventContext = new AsyncLocalStorage<{
  initiatorId: string;
  automation?: AutomationEventContext;
  // Set by board runs: per-task events skip their WebSocket message and the
  // run sends one project refresh instead.
  batchBroadcast?: boolean;
}>();

/** Automation ids that caused the current change, outermost first. */
export function currentAutomationChain(): readonly string[] {
  return eventContext.getStore()?.automation?.chain ?? [];
}

export type EventPayload<T = unknown> = {
  type: string;
  data: T;
  timestamp: string;
};

export async function shutdownEventBus(): Promise<void> {
  EVENTS.removeAllListeners();
}

export async function publishEvent(
  eventType: string,
  data: unknown,
  options?: { waitForHandlers?: boolean },
): Promise<void> {
  let enhancedData = null;
  if (typeof data === "object" && data !== null) {
    const store = eventContext.getStore();
    enhancedData = {
      ...data,
      initiatorId: store?.initiatorId,
      ...(store?.automation
        ? { automationChain: [...store.automation.chain] }
        : {}),
      ...(store?.batchBroadcast ? { batched: true } : {}),
    };
  }

  const payload: EventPayload = {
    type: eventType,
    data: enhancedData || data,
    timestamp: new Date().toISOString(),
  };

  try {
    if (options?.waitForHandlers) {
      // EventEmitter.emit discards promises. Bounded producers must await the
      // actual subscriber wrappers before starting their next item.
      for (const listener of EVENTS.listeners(eventType))
        await listener(payload);
    } else {
      EVENTS.emit(eventType, payload);
    }
  } catch (error) {
    console.error("Failed to publish event:", error);
    throw error;
  }
}

export async function subscribeToEvent<T>(
  eventType: string,
  handler: (data: T) => Promise<void>,
): Promise<void> {
  try {
    EVENTS.on(eventType, async (payload: EventPayload<T>) => {
      try {
        await handler(payload.data);
      } catch (error) {
        console.error(`Error processing event ${eventType}:`, error);
      }
    });
  } catch (error) {
    console.error("Failed to subscribe to event:", error);
    throw error;
  }
}

process.on("SIGTERM", () => {
  shutdownEventBus().catch(console.error);
});
