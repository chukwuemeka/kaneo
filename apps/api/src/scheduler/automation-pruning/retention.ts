const DAY_MS = 24 * 60 * 60 * 1000;

export const AUTOMATION_RUN_RETENTION_DAYS = 30;
export const AUTOMATION_RUNS_KEPT_PER_AUTOMATION = 500;
// Ledger rows are only needed while their fire time can still be inside the
// due-trigger lookback (24h). A claim is written at or after its fire time,
// so a claim this old can never be matched again.
export const DUE_LEDGER_RETENTION_DAYS = 30;

export function retentionCutoff(now: Date, days: number): Date {
  return new Date(now.getTime() - days * DAY_MS);
}
