import { sendDelivery } from "./send-delivery";

/**
 * Drains the automation delivery queue on every instance. The database lease
 * in `claimDelivery` keeps instances apart, so Redis is not needed.
 */
export function startAutomationDeliveryWorker() {
  let running: Promise<unknown> | null = null;
  const tick = () => {
    if (running) return;
    running = (async () => {
      // A short burst per tick, so a busy rule doesn't wait a second a message.
      for (let sent = 0; sent < 20 && (await sendDelivery()); sent++);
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
