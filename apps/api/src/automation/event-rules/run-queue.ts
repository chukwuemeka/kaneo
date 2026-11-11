/**
 * Runs jobs after the current request has moved on, one at a time per key,
 * in the order they were queued. In-process only: pending jobs are lost if
 * the instance stops (accepted for v1).
 */
export function createRunQueue(onError: (error: unknown) => void) {
  const tails = new Map<string, Promise<void>>();

  return {
    enqueue(key: string, job: () => Promise<void>) {
      const previous = tails.get(key) ?? Promise.resolve();
      const next = previous
        // The publisher's transaction and response finish first.
        .then(() => new Promise<void>((resolve) => setImmediate(resolve)))
        .then(job)
        .catch(onError);
      tails.set(key, next);
      void next.then(() => {
        if (tails.get(key) === next) tails.delete(key);
      });
    },
    /** Resolves once every queued job, including ones they queue, is done. */
    async drain() {
      while (tails.size > 0) await Promise.all(tails.values());
    },
  };
}
