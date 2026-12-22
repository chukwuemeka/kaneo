import { EventEmitter } from "node:events";
import { drainEventWork, trackEventWork } from "./pending";

const EVENTS = new EventEmitter();
EVENTS.setMaxListeners(100);

export { type AutomationEventContext, eventContext } from "./event-context";
import { eventContext } from "./event-context";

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
  await drainEventWork();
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
    const handle = async (payload: EventPayload<T>, options?: EventOptions) => {
      try {
        await handler(payload.data, options);
      } catch (error) {
        if (options?.requireDelivery) throw error;
        console.error(`Error processing event ${eventType}:`, error);
      }
    };
    EVENTS.on(eventType, (payload, options) =>
      trackEventWork(handle(payload, options)),
    );
  } catch (error) {
    console.error("Failed to subscribe to event:", error);
    throw error;
  }
}
