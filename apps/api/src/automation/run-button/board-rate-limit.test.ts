import { describe, expect, it } from "vite-plus/test";
import { createBoardRunLimiter } from "./board-rate-limit";

describe("createBoardRunLimiter", () => {
  it("allows the limit per window, per project", () => {
    const limiter = createBoardRunLimiter(2, 1000);
    expect(limiter.take("p1", 0)).toBe(true);
    expect(limiter.take("p1", 10)).toBe(true);
    expect(limiter.take("p1", 20)).toBe(false);
    expect(limiter.take("p2", 20)).toBe(true);
  });

  it("frees a slot once the oldest run leaves the window", () => {
    const limiter = createBoardRunLimiter(1, 1000);
    expect(limiter.take("p1", 0)).toBe(true);
    expect(limiter.take("p1", 999)).toBe(false);
    expect(limiter.take("p1", 1000)).toBe(true);
  });

  it("forgets projects once their window empties", () => {
    const limiter = createBoardRunLimiter(1, 1000);
    limiter.take("p1", 0);
    limiter.take("p2", Date.now() + 5000);
    expect(limiter.size()).toBe(1);
  });
});
