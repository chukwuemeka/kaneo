import { describe, expect, it } from "vite-plus/test";
import {
  deliveryOutcome,
  isRetryable,
  MAX_DELIVERY_ATTEMPTS,
  retryDelaySeconds,
} from "./retry-policy";

describe("isRetryable", () => {
  it("retries transient failures only", () => {
    expect(isRetryable("network", null)).toBe(true);
    expect(isRetryable("timeout", null)).toBe(true);
    expect(isRetryable("http", 503)).toBe(true);
    expect(isRetryable("http", 429)).toBe(true);
    expect(isRetryable("http", 408)).toBe(true);
    expect(isRetryable("http", 404)).toBe(false);
    expect(isRetryable("destination", null)).toBe(false);
    expect(isRetryable("not_configured", null)).toBe(false);
  });
});

describe("retryDelaySeconds", () => {
  it("backs off from 5 to 30 seconds", () => {
    expect(retryDelaySeconds(1)).toBe(5);
    expect(retryDelaySeconds(2)).toBe(30);
    expect(retryDelaySeconds(5)).toBe(30);
  });
});

describe("deliveryOutcome", () => {
  it("succeeds without an error", () => {
    expect(deliveryOutcome(1, null).state).toBe("succeeded");
  });

  it("stays pending for a retryable error until attempts run out", () => {
    const error = { code: "http", statusCode: 502 };
    expect(deliveryOutcome(1, error).state).toBe("pending");
    expect(deliveryOutcome(MAX_DELIVERY_ATTEMPTS, error)).toEqual({
      state: "failed",
      errorCode: "http",
      statusCode: 502,
    });
  });

  it("fails at once for a permanent error", () => {
    expect(
      deliveryOutcome(1, { code: "destination", statusCode: null }).state,
    ).toBe("failed");
  });
});
