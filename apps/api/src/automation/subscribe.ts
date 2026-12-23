import { eventContext, subscribeToEvent } from "../events";
import { createEventRuleCache } from "./event-rules/event-rule-cache";
import {
  EVENT_ALIASES,
  type EventSubject,
  readEventSubject,
  SUBSCRIBED_EVENTS,
  type SubscribedEvent,
} from "./event-rules/event-subject";
import {
  fanOutInvalidation,
  listenForInvalidations,
} from "./event-rules/invalidation-fanout";
import { loadEventRules } from "./event-rules/load-event-rules";
import { readProjectChangeSubjects } from "./event-rules/read-project-change-subjects";
import { createRunQueue } from "./event-rules/run-queue";
import { triggerMatches } from "./event-rules/trigger-matches";
import { runAutomation } from "./run";

const cache = createEventRuleCache(loadEventRules);
const queue = createRunQueue((error) =>
  console.error("Event automation run failed:", error),
);

/** Waits for every queued event rule run; for shutdown and tests. */
export const drainAutomationRuns = () => queue.drain();

const SHUTDOWN_TIMEOUT_MS = 10_000;

/** Stops taking event runs and waits briefly for queued ones; for shutdown. */
export async function stopAutomationRuns() {
  const dropped = await queue.stop(SHUTDOWN_TIMEOUT_MS);
  if (dropped > 0)
    console.warn(`Dropped ${dropped} unfinished event automation runs`);
}

async function runMatchingRules(subject: EventSubject) {
  const rules = await cache.get(subject.projectId);
  for (const rule of rules) {
    if (!triggerMatches(rule.trigger, subject)) continue;
    // The runner reloads the task, checks conditions and the loop guard,
    // and logs the outcome.
    await runAutomation(rule, {
      task: { id: subject.taskId },
      actor: { kind: "system", triggeredByUserId: subject.actorId },
      trigger: {
        event: subject.event,
        automationChain: subject.automationChain,
        commentContent: subject.commentContent,
      },
      // The task is no longer in the rule's project when it has left.
      ...(subject.projectChange?.direction === "left"
        ? { taskLeftProject: true as const }
        : {}),
    });
  }
}

function listen(published: string, event: SubscribedEvent) {
  void subscribeToEvent(published, async (payload: unknown) => {
    const subject = readEventSubject(event, payload);
    if (!subject) return;
    // Leave the publisher's context: the chain travels in the payload.
    eventContext.exit(() =>
      queue.enqueue(subject.projectId, () => runMatchingRules(subject)),
    );
  });
}

// A project move is published once as `task.moved`; each side of it is its
// own subject, queued under its own project.
function listenForProjectChanges() {
  void subscribeToEvent("task.moved", async (payload: unknown) => {
    for (const subject of readProjectChangeSubjects(payload))
      eventContext.exit(() =>
        queue.enqueue(subject.projectId, () => runMatchingRules(subject)),
      );
  });
}

let registered = false;

/**
 * Runs event rules for changes published on this instance. The local event
 * bus never carries Redis fan-out (that goes straight to WebSockets), so a
 * change runs its rules once, on the instance that made it. Only cache
 * invalidations cross instances.
 */
export function registerAutomationSubscriber() {
  if (registered) return;
  registered = true;
  for (const event of SUBSCRIBED_EVENTS) listen(event, event);
  for (const [published, event] of Object.entries(EVENT_ALIASES))
    listen(published, event);
  listenForProjectChanges();

  void subscribeToEvent("automation.changed", async (payload: unknown) => {
    const projectId = (payload as { projectId?: unknown } | null)?.projectId;
    if (typeof projectId !== "string") return;
    cache.invalidate(projectId);
    await fanOutInvalidation(projectId);
  });
  listenForInvalidations(cache.invalidate).catch((error) =>
    console.error("Failed to listen for automation changes:", error),
  );
}
