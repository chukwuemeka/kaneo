import { sql } from "drizzle-orm";
import db from "../database";
import { deleteInBatches } from "./automation-pruning/delete-in-batches";
import {
  AUTOMATION_RUN_RETENTION_DAYS,
  AUTOMATION_RUNS_KEPT_PER_AUTOMATION,
  DUE_LEDGER_RETENTION_DAYS,
  retentionCutoff,
} from "./automation-pruning/retention";
import { withJobLease } from "./leader-lock";

export const AUTOMATION_PRUNING_LEASE = "automation-run-pruning";

const BATCH_SIZE = 1000;
// Bounds one tick; leftovers are deleted on the next one.
const MAX_BATCHES = 50;
const LIMITS = { batchSize: BATCH_SIZE, maxBatches: MAX_BATCHES };

async function rowCount(query: ReturnType<typeof sql>) {
  const result = await db.execute(query);
  return result.rowCount ?? 0;
}

// Uses automation_run_createdAt_idx.
function deleteOldRuns(cutoff: Date) {
  return (limit: number) =>
    rowCount(sql`
      delete from automation_run where id in (
        select id from automation_run
        where created_at < ${cutoff.toISOString()}
        limit ${limit}
      )`);
}

// Walks automation_run_automation_created_idx newest first per automation.
function deleteRunsBeyondCap(keep: number) {
  return (limit: number) =>
    rowCount(sql`
      delete from automation_run where id in (
        select id from (
          select id, row_number() over (
            partition by automation_id order by created_at desc, id desc
          ) as rank
          from automation_run
        ) ranked
        where rank > ${keep}
        limit ${limit}
      )`);
}

// Pruned by claim time, not due date: a claim is written at or after its
// fire time, so an old claim's fire time is long past the 24h lookback even
// for large "+" offsets, where the due date alone would not prove that.
function deleteOldLedgerRows(cutoff: Date) {
  return (limit: number) =>
    rowCount(sql`
      delete from automation_due_fired where id in (
        select id from automation_due_fired
        where created_at < ${cutoff.toISOString()}
        limit ${limit}
      )`);
}

/** Deletes old automation runs and due-trigger ledger rows. */
export async function pruneAutomationRuns(
  now: Date = new Date(),
): Promise<{ degraded: boolean; deleted: number }> {
  const steps = [
    [
      "old runs",
      deleteOldRuns(retentionCutoff(now, AUTOMATION_RUN_RETENTION_DAYS)),
    ],
    [
      "runs beyond the per-automation cap",
      deleteRunsBeyondCap(AUTOMATION_RUNS_KEPT_PER_AUTOMATION),
    ],
    [
      "old due ledger rows",
      deleteOldLedgerRows(retentionCutoff(now, DUE_LEDGER_RETENTION_DAYS)),
    ],
  ] as const;

  let degraded = false;
  let deleted = 0;
  for (const [label, step] of steps) {
    try {
      const result = await deleteInBatches(step, LIMITS);
      deleted += result.deleted;
      if (!result.exhausted)
        console.warn(`Automation pruning left ${label} for the next tick`, {
          deleted: result.deleted,
        });
    } catch (error) {
      degraded = true;
      console.error(`Failed to prune ${label}`, error);
    }
  }
  return { degraded, deleted };
}

/** Cron entry point: one instance at a time. */
export function checkAutomationRunPruning() {
  return withJobLease(
    AUTOMATION_PRUNING_LEASE,
    () => pruneAutomationRuns(),
    () => ({ degraded: false, deleted: 0 }),
  );
}
