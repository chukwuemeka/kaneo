// Test double for the drizzle client: each query, whether a select chain or a
// `db.query.<table>.findFirst`, resolves to the next queued result in order.
export function queuedDb() {
  const results: unknown[] = [];
  const next = () => Promise.resolve(results.shift());

  const chain = (): unknown =>
    new Proxy(
      {},
      {
        get(_target, prop) {
          if (prop === "then") {
            const promise = next();
            return promise.then.bind(promise);
          }
          return () => chain();
        },
      },
    );

  const db = {
    select: () => chain(),
    query: new Proxy({}, { get: () => ({ findFirst: next, findMany: next }) }),
  };

  return {
    db,
    queue: (...values: unknown[]) => results.push(...values),
    reset: () => results.splice(0),
  };
}
