import { AsyncLocalStorage } from "node:async_hooks";
import { EventEmitter } from "node:events";

const EVENTS = new EventEmitter();
EVENTS.setMaxListeners(100);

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

/** Automation ids that caused the current change, outermost first. */
export function currentAutomationChain(): readonly string[] {
  return eventContext.getStore()?.automation?.chain ?? [];
}

export type EventPayload<T = unknown> = {
  type: string;
  data: T;
  timestamp: string;
};

type EventOptions = { waitForHandlers?: boolean; requireDelivery?: boolean };

export async function shutdownEventBus(): Promise<void> {
  EVENTS.removeAllListeners();
}

/**
 * Publish after the change's transaction commits: subscribers, including
 * event automations, read the database and must see the change. Event
 * automations also reload the task before acting, so a run never relies on
 * the payload's copy of it.
 */
export async function publishEvent(
  eventType: string,
  data: unknown,
  options?: EventOptions,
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
    if (options?.waitForHandlers || options?.requireDelivery) {
      // EventEmitter.emit discards promises. Bounded producers must await the
      // actual subscriber wrappers before starting their next item.
      for (const listener of EVENTS.listeners(eventType))
        await listener(payload, options);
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
  handler: (data: T, options?: EventOptions) => Promise<void>,
): Promise<void> {
  try {
    EVENTS.on(
      eventType,
      async (payload: EventPayload<T>, options?: EventOptions) => {
        try {
          await handler(payload.data, options);
        } catch (error) {
          if (options?.requireDelivery) throw error;
          console.error(`Error processing event ${eventType}:`, error);
        }
      },
    );
  } catch (error) {
    console.error("Failed to subscribe to event:", error);
    throw error;
  }
}

process.on("SIGTERM", () => {
  shutdownEventBus().catch(console.error);
});
