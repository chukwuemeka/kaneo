export const MAX_DELIVERY_ATTEMPTS = 3;

/** Network failures, timeouts, 408, 429 and 5xx are worth another attempt. */
export function isRetryable(errorCode: string, statusCode: number | null) {
  if (
    errorCode === "network" ||
    errorCode === "timeout" ||
    errorCode === "smtp_transient"
  )
    return true;
  if (errorCode !== "http") return false;
  return statusCode === 408 || statusCode === 429 || (statusCode ?? 0) >= 500;
}

/** Seconds before the next attempt after `attempts` tries: 5s, then 30s. */
export function retryDelaySeconds(attempts: number) {
  return attempts <= 1 ? 5 : 30;
}

export type DeliveryOutcome = {
  state: "pending" | "succeeded" | "failed";
  errorCode: string | null;
  statusCode: number | null;
};

/** What a finished attempt leaves the delivery as. */
export function deliveryOutcome(
  attempts: number,
  error: { code: string; statusCode: number | null } | null,
): DeliveryOutcome {
  if (!error) return { state: "succeeded", errorCode: null, statusCode: null };
  const retry =
    isRetryable(error.code, error.statusCode) &&
    attempts < MAX_DELIVERY_ATTEMPTS;
  return {
    state: retry ? "pending" : "failed",
    errorCode: error.code,
    statusCode: error.statusCode,
  };
}
