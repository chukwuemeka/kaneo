/** Members worth drawing: the assignee already has their own avatar. */
export function visibleMemberIds(
  memberIds: readonly string[] | undefined,
  assigneeId: string | null | undefined,
) {
  return (memberIds ?? []).filter((id) => id !== assigneeId);
}
