// True when `next` is a reordering of `current`: the same ids, each once.
export function isSameIdSet(current: string[], next: string[]) {
  if (current.length !== next.length) return false;
  const remaining = new Set(current);
  for (const id of next) {
    if (!remaining.delete(id)) return false;
  }
  return remaining.size === 0;
}
