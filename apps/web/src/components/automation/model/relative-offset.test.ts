import { describe, expect, it } from "vite-plus/test";
import { formatOffset, parseOffset } from "./relative-offset";

describe("relative offset", () => {
  it("parses signed offsets", () => {
    expect(parseOffset("-2d")).toEqual({
      direction: "before",
      amount: 2,
      unit: "d",
    });
    expect(parseOffset("+30m")).toEqual({
      direction: "after",
      amount: 30,
      unit: "m",
    });
    expect(parseOffset("2d")).toBeNull();
  });

  it("formats and clamps amounts", () => {
    expect(formatOffset({ direction: "before", amount: 3, unit: "h" })).toBe(
      "-3h",
    );
    expect(formatOffset({ direction: "after", amount: -4, unit: "d" })).toBe(
      "+0d",
    );
    expect(formatOffset({ direction: "after", amount: 1.7, unit: "w" })).toBe(
      "+1w",
    );
  });
});
