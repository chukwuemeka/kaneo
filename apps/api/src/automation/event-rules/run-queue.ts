/**
 * Runs jobs after the current request has moved on, one at a time per key,
 * in the order they were queued. In-process only: pending jobs are lost if
 * the instance stops (accepted for v1).
 */
export function createRunQueue(onError: (error: unknown) => void) {
  const tails = new Map<string, Promise<void>>();
  let pending = 0;
  let stopped = false;

  return {
    enqueue(key: string, job: () => Promise<void>) {
      if (stopped) {
        onError(new Error(`Shutting down; dropped event run for ${key}`));
        return;
      }
      pending += 1;
      const previous = tails.get(key) ?? Promise.resolve();
      const next = previous
        // The publisher's transaction and response finish first.
        .then(() => new Promise<void>((resolve) => setImmediate(resolve)))
        .then(job)
        .catch(onError)
        .finally(() => {
          pending -= 1;
        });
      tails.set(key, next);
      void next.then(() => {
        if (tails.get(key) === next) tails.delete(key);
      });
    },
    /** Resolves once every queued job, including ones they queue, is done. */
    async drain() {
      while (tails.size > 0) await Promise.all(tails.values());
    },
    /**
     * Refuses new jobs, then waits up to `timeoutMs` for queued ones.
     * Returns how many were still unfinished.
     */
    async stop(timeoutMs: number): Promise<number> {
      stopped = true;
      let timer: NodeJS.Timeout | undefined;
      await Promise.race([
        this.drain(),
        new Promise<void>((resolve) => {
          timer = setTimeout(resolve, timeoutMs);
        }),
      ]);
      clearTimeout(timer);
      return pending;
    },
  };
}
