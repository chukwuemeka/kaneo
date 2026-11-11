import { afterEach, describe, expect, it } from "vite-plus/test";
import { fanOutInvalidation, parseInvalidation } from "./invalidation-fanout";

const REDIS_ENV = ["REDIS_URL", "REDIS_SENTINELS", "REDIS_CLUSTER_NODES"];
const saved = Object.fromEntries(
  REDIS_ENV.map((key) => [key, process.env[key]]),
);

afterEach(() => {
  for (const key of REDIS_ENV) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
});

describe("parseInvalidation", () => {
  it("reads another instance's project id", () => {
    expect(
      parseInvalidation(JSON.stringify({ projectId: "p", origin: "other" })),
    ).toBe("p");
  });

  it("ignores malformed messages", () => {
    expect(parseInvalidation("not json")).toBeNull();
    expect(parseInvalidation(JSON.stringify({ projectId: 1 }))).toBeNull();
  });
});

describe("fanOutInvalidation", () => {
  it("does nothing without Redis", async () => {
    for (const key of REDIS_ENV) delete process.env[key];
    await expect(fanOutInvalidation("p")).resolves.toBeUndefined();
  });
});
