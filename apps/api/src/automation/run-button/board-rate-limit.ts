// Board runs touch up to 500 tasks each, so each project gets a small budget.
// Counted per API instance: a single instance needs no Redis, and with several
// instances each one enforces its own window.
export const BOARD_RUNS_PER_WINDOW = 10;
export const BOARD_RUN_WINDOW_MS = 60_000;

/** A sliding-window counter keyed by project. */
export function createBoardRunLimiter(
  limit = BOARD_RUNS_PER_WINDOW,
  windowMs = BOARD_RUN_WINDOW_MS,
) {
  const starts = new Map<string, number[]>();
  // Drops projects whose window has emptied, so idle projects free memory.
  const prune = (now: number) => {
    for (const [projectId, times] of starts)
      if (times.every((time) => now - time >= windowMs))
        starts.delete(projectId);
  };
  return {
    /** Projects currently tracked; empty windows are dropped. */
    size: () => {
      prune(Date.now());
      return starts.size;
    },
    /** Records a run and returns true, or returns false when over the limit. */
    take(projectId: string, now = Date.now()): boolean {
      prune(now);
      const recent = (starts.get(projectId) ?? []).filter(
        (time) => now - time < windowMs,
      );
      if (recent.length >= limit) {
        starts.set(projectId, recent);
        return false;
      }
      recent.push(now);
      starts.set(projectId, recent);
      return true;
    },
  };
}

export const boardRunLimiter = createBoardRunLimiter();
