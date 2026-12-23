type Translate = (key: string, options?: Record<string, unknown>) => string;

/** Text for member_added and member_removed; the actor is shown beside it. */
export function memberActivityText(
  type: string,
  eventData: Record<string, unknown> | null,
  t: Translate,
): string | null {
  if (type !== "member_added" && type !== "member_removed") return null;
  const added = type === "member_added";
  if (eventData?.isSelf) {
    return t(added ? "activity:joinedCard" : "activity:leftCard");
  }
  const name = String(eventData?.memberName ?? "");
  return t(added ? "activity:addedMember" : "activity:removedMember", {
    name,
  });
}
