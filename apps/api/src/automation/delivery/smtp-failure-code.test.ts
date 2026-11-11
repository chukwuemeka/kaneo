import { describe, expect, it } from "vite-plus/test";
import { isRetryable } from "./retry-policy";
import { smtpFailureCode } from "./smtp-failure-code";

const smtpError = (code: string, responseCode?: number) =>
  Object.assign(new Error("x"), { code, responseCode });

describe("smtpFailureCode", () => {
  it("never retries a permanent rejection", () => {
    for (const error of [
      smtpError("EENVELOPE", 550),
      smtpError("EMESSAGE", 554),
      smtpError("EAUTH", 535),
      smtpError("UNKNOWN", 553),
    ]) {
      const code = smtpFailureCode(error);
      expect(code).toBe("smtp_rejected");
      expect(isRetryable(code, null)).toBe(false);
    }
  });

  it("retries a temporary failure", () => {
    for (const error of [
      smtpError("ECONNECTION"),
      smtpError("ESOCKET", 421),
      new Error("boom"),
    ]) {
      const code = smtpFailureCode(error);
      expect(code).toBe("smtp_transient");
      expect(isRetryable(code, null)).toBe(true);
    }
  });
});
