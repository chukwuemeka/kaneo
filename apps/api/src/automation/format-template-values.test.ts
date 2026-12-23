import { describe, expect, it } from "vite-plus/test";
import { formatDueDate, formatPriority } from "./format-template-values";

describe("formatPriority", () => {
  it.each([
    ["no-priority", "No priority"],
    ["low", "Low"],
    ["medium", "Medium"],
    ["high", "High"],
    ["urgent", "Urgent"],
  ])("formats %s", (input, expected) => {
    expect(formatPriority(input)).toBe(expected);
  });
});

describe("formatDueDate", () => {
  it("handles no date", () => {
    expect(formatDueDate(null)).toBe("No due date");
  });

  it("uses D Mon YYYY without a leading zero", () => {
    expect(formatDueDate(new Date("2026-12-23T12:00:00Z"))).toBe("23 Dec 2026");
    expect(formatDueDate(new Date("2026-01-05T12:00:00Z"))).toBe("5 Jan 2026");
  });

  it("uses the UTC date near midnight", () => {
    expect(formatDueDate(new Date("2026-12-23T23:30:00Z"))).toBe("23 Dec 2026");
    expect(formatDueDate(new Date("2026-12-24T00:10:00Z"))).toBe("24 Dec 2026");
  });
});
