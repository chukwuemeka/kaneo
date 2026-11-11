import { eventContext, subscribeToEvent } from "../events";
import { createEventRuleCache } from "./event-rules/event-rule-cache";
import {
  type EventSubject,
  readEventSubject,
  SUBSCRIBED_EVENTS,
} from "./event-rules/event-subject";
import { loadEventRules } from "./event-rules/load-event-rules";
import { createRunQueue } from "./event-rules/run-queue";
import { triggerMatches } from "./event-rules/trigger-matches";
import { runAutomation } from "./run";

const cache = createEventRuleCache(loadEventRules);
const queue = createRunQueue((error) =>
  console.error("Event automation run failed:", error),
);

/** Waits for every queued event rule run; for shutdown and tests. */
export const drainAutomationRuns = () => queue.drain();

async function runMatchingRules(subject: EventSubject) {
  const rules = await cache.get(subject.projectId);
  for (const rule of rules) {
    if (!triggerMatches(rule.trigger, subject)) continue;
    // The runner checks conditions and the loop guard, and logs the outcome.
    await runAutomation(rule, {
      task: { id: subject.taskId },
      actor: { kind: "system", triggeredByUserId: subject.actorId },
      trigger: {
        event: subject.event,
        automationChain: subject.automationChain,
      },
    });
  }
}

let registered = false;

/**
 * Runs event rules for changes published on this instance. The local event
 * bus never carries Redis fan-out (that goes straight to WebSockets), so a
 * change runs its rules once, on the instance that made it.
 */
export function registerAutomationSubscriber() {
  if (registered) return;
  registered = true;
  for (const event of SUBSCRIBED_EVENTS) {
    void subscribeToEvent(event, async (payload: unknown) => {
      const subject = readEventSubject(event, payload);
      if (!subject) return;
      // Leave the publisher's context: the chain travels in the payload.
      eventContext.exit(() =>
        queue.enqueue(subject.projectId, () => runMatchingRules(subject)),
      );
    });
  }
  void subscribeToEvent("automation.changed", async (payload: unknown) => {
    const projectId = (payload as { projectId?: unknown } | null)?.projectId;
    if (typeof projectId === "string") cache.invalidate(projectId);
  });
}
