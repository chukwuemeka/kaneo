import { describe, expect, it } from "vite-plus/test";
import { resolveRelativeDate } from "./resolve-relative-date";

const base = new Date("2026-03-10T09:00:00.000Z");
const at = (offset: string) => resolveRelativeDate(offset, base).toISOString();

describe("resolveRelativeDate", () => {
  it("adds each unit", () => {
    expect(at("+30m")).toBe("2026-03-10T09:30:00.000Z");
    expect(at("+2h")).toBe("2026-03-10T11:00:00.000Z");
    expect(at("+3d")).toBe("2026-03-13T09:00:00.000Z");
    expect(at("+1w")).toBe("2026-03-17T09:00:00.000Z");
  });

  it("subtracts negative offsets", () => {
    expect(at("-2d")).toBe("2026-03-08T09:00:00.000Z");
    expect(at("-0h")).toBe(base.toISOString());
  });

  it("does not mutate the base date", () => {
    resolveRelativeDate("+1d", base);
    expect(base.toISOString()).toBe("2026-03-10T09:00:00.000Z");
  });

  it("rejects malformed offsets", () => {
    for (const offset of ["3d", "+3", "+d", "+3y", "+ 3d", ""]) {
      expect(() => resolveRelativeDate(offset, base)).toThrow();
    }
  });
});
