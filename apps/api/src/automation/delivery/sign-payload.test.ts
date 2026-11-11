import { createHmac } from "node:crypto";
import { describe, expect, it } from "vite-plus/test";
import { signPayload } from "./sign-payload";

describe("signPayload", () => {
  it("signs the timestamp and body with HMAC-SHA256", () => {
    const expected = createHmac("sha256", "secret")
      .update('1700000000.{"a":1}')
      .digest("hex");
    expect(signPayload("secret", "1700000000", '{"a":1}')).toBe(
      `sha256=${expected}`,
    );
  });

  it("changes when the body, timestamp or secret changes", () => {
    const base = signPayload("secret", "1", "body");
    expect(signPayload("secret", "1", "body2")).not.toBe(base);
    expect(signPayload("secret", "2", "body")).not.toBe(base);
    expect(signPayload("other", "1", "body")).not.toBe(base);
  });
});
