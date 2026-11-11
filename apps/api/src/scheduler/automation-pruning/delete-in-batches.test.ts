import { describe, expect, it, vi } from "vite-plus/test";
import { deleteInBatches } from "./delete-in-batches";
import { DUE_TRIGGER_LOOKBACK_MS } from "../automation-due/due-trigger-window";
import { DUE_LEDGER_RETENTION_DAYS, retentionCutoff } from "./retention";

function fakeTable(rows: number) {
  let left = rows;
  return vi.fn(async (limit: number) => {
    const count = Math.min(limit, left);
    left -= count;
    return count;
  });
}

describe("deleteInBatches", () => {
  it("stops after a short batch", async () => {
    const batch = fakeTable(25);
    expect(
      await deleteInBatches(batch, { batchSize: 10, maxBatches: 5 }),
    ).toEqual({ deleted: 25, exhausted: true });
    expect(batch).toHaveBeenCalledTimes(3);
  });

  it("makes one extra call when rows end on a batch boundary", async () => {
    const batch = fakeTable(20);
    expect(
      await deleteInBatches(batch, { batchSize: 10, maxBatches: 5 }),
    ).toEqual({ deleted: 20, exhausted: true });
    expect(batch).toHaveBeenCalledTimes(3);
  });

  it("reports leftovers when the batch cap is reached", async () => {
    const batch = fakeTable(100);
    expect(
      await deleteInBatches(batch, { batchSize: 10, maxBatches: 3 }),
    ).toEqual({ deleted: 30, exhausted: false });
  });

  it("handles an empty table", async () => {
    expect(
      await deleteInBatches(fakeTable(0), { batchSize: 10, maxBatches: 3 }),
    ).toEqual({ deleted: 0, exhausted: true });
  });
});

describe("retentionCutoff", () => {
  it("subtracts whole days", () => {
    expect(
      retentionCutoff(new Date("2026-11-30T12:00:00.000Z"), 30).toISOString(),
    ).toBe("2026-10-31T12:00:00.000Z");
  });

  it("keeps the ledger far beyond the due-trigger lookback", () => {
    expect(DUE_LEDGER_RETENTION_DAYS * 24 * 60 * 60 * 1000).toBeGreaterThan(
      DUE_TRIGGER_LOOKBACK_MS * 2,
    );
  });
});
