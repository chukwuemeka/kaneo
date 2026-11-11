import type { DeliveryLane } from "./claim-delivery";
import { sendDelivery } from "./send-delivery";

function startLane(lane: DeliveryLane) {
  let running: Promise<unknown> | null = null;
  const tick = () => {
    if (running) return;
    running = (async () => {
      // A short burst per tick, so a busy rule doesn't wait a second a message.
      for (let sent = 0; sent < 20 && (await sendDelivery(lane)); sent++);
    })()
      .catch(() => {
        // Database errors may embed payloads.
        console.error("Automation delivery worker failed");
      })
      .finally(() => {
        running = null;
      });
  };
  const timer = setInterval(tick, 1_000);
  timer.unref();
  tick();
  return async () => {
    clearInterval(timer);
    await running;
  };
}

/**
 * Drains the automation delivery queue on every instance, with email and
 * HTTP (chat, webhook) in separate lanes. The database lease in
 * `claimDelivery` keeps instances apart, so Redis is not needed.
 */
export function startAutomationDeliveryWorker() {
  const stops = [startLane("email"), startLane("http")];
  return async () => {
    await Promise.all(stops.map((stop) => stop()));
  };
}
