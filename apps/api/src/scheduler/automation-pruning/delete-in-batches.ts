/**
 * Calls `deleteBatch` until it deletes fewer than `batchSize` rows or
 * `maxBatches` is reached. `exhausted` is false when rows may remain.
 */
export async function deleteInBatches(
  deleteBatch: (limit: number) => Promise<number>,
  { batchSize, maxBatches }: { batchSize: number; maxBatches: number },
): Promise<{ deleted: number; exhausted: boolean }> {
  let deleted = 0;
  for (let batch = 0; batch < maxBatches; batch += 1) {
    const count = await deleteBatch(batchSize);
    deleted += count;
    if (count < batchSize) return { deleted, exhausted: true };
  }
  return { deleted, exhausted: false };
}
