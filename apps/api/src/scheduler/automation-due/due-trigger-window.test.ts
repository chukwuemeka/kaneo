import { describe, expect, it } from "vite-plus/test";
import { DUE_DATE_DURATION_MS } from "../reminder-timing";
import {
  DUE_TRIGGER_LOOKBACK_MS,
  dueTriggerFireAt,
  dueTriggerWindow,
} from "./due-trigger-window";

const DAY = 24 * 60 * 60 * 1000;
const dueDate = new Date("2026-11-20T00:00:00.000Z");
const fireAt = (offset: string) => dueTriggerFireAt(offset, dueDate);

function inWindow(offset: string, due: Date, now: Date) {
  const { start, end } = dueTriggerWindow({ offset, now });
  return due.getTime() > start.getTime() && due.getTime() <= end.getTime();
}

describe("dueTriggerFireAt", () => {
  it("counts offsets from the end of the due day, like reminders", () => {
    expect(dueTriggerFireAt("-1d", dueDate)).toEqual(dueDate);
    expect(dueTriggerFireAt("-2d", dueDate).toISOString()).toBe(
      "2026-11-19T00:00:00.000Z",
    );
    expect(dueTriggerFireAt("+1h", dueDate).toISOString()).toBe(
      "2026-11-21T01:00:00.000Z",
    );
    expect(dueTriggerFireAt("+0m", dueDate).getTime()).toBe(
      dueDate.getTime() + DUE_DATE_DURATION_MS,
    );
  });
});

describe("dueTriggerWindow", () => {
  it("includes the exact fire time and excludes a moment before", () => {
    const fireAt = dueTriggerFireAt("-2d", dueDate);
    expect(inWindow("-2d", dueDate, fireAt)).toBe(true);
    expect(inWindow("-2d", dueDate, new Date(fireAt.getTime() - 1))).toBe(
      false,
    );
  });

  it("keeps matching through the lookback, then stops", () => {
    const fireAt = dueTriggerFireAt("+1h", dueDate).getTime();
    expect(
      inWindow("+1h", dueDate, new Date(fireAt + DUE_TRIGGER_LOOKBACK_MS - 1)),
    ).toBe(true);
    expect(
      inWindow("+1h", dueDate, new Date(fireAt + DUE_TRIGGER_LOOKBACK_MS)),
    ).toBe(false);
  });

  it("handles due dates that are not at UTC midnight", () => {
    // A day start in UTC+1 is stored as 23:00 the previous UTC day.
    const local = new Date("2026-11-19T23:00:00.000Z");
    const fireAt = dueTriggerFireAt("-1d", local);
    expect(fireAt.toISOString()).toBe("2026-11-19T23:00:00.000Z");
    expect(inWindow("-1d", local, fireAt)).toBe(true);
    expect(inWindow("-1d", dueDate, fireAt)).toBe(false);
  });

  it("ignores fire times before the rule was armed", () => {
    const armedAt = new Date(fireAt("-1d").getTime() + 1);
    const window = (now: Date, armed: Date) =>
      dueTriggerWindow({ offset: "-1d", now, armedAt: armed });
    const inArmed = (now: Date, armed: Date) => {
      const { start, end } = window(now, armed);
      return (
        dueDate.getTime() > start.getTime() &&
        dueDate.getTime() <= end.getTime()
      );
    };
    const later = new Date(armedAt.getTime() + 60_000);
    expect(inArmed(later, armedAt)).toBe(false);
    // Armed exactly at the fire time still fires.
    expect(inArmed(later, fireAt("-1d"))).toBe(true);
    // Armed long ago: only the lookback applies.
    expect(window(later, new Date(0)).start).toEqual(
      dueTriggerWindow({ offset: "-1d", now: later }).start,
    );
  });

  it("works for weeks and minutes", () => {
    const { end } = dueTriggerWindow({ offset: "-1w", now: dueDate });
    expect(end.getTime()).toBe(dueDate.getTime() + 7 * DAY - DAY);
    const minutes = dueTriggerWindow({
      offset: "+30m",
      now: dueDate,
      lookbackMs: 0,
    });
    expect(minutes.start).toEqual(minutes.end);
  });
});
