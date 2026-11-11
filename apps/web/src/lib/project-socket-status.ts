// Open project sockets, counted because a project can have more than one
// subscriber. Lets a mutation skip a refetch the socket will cause anyway.
const open = new Map<string, number>();

export function markProjectSocketOpen(projectId: string, isOpen: boolean) {
  const count = (open.get(projectId) ?? 0) + (isOpen ? 1 : -1);
  if (count > 0) open.set(projectId, count);
  else open.delete(projectId);
}

export function isProjectSocketOpen(projectId: string): boolean {
  return open.has(projectId);
}
