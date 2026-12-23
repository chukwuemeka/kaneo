import { parseMentionIds } from "../../../utils/parse-mentions";
import type { AutomationAction } from "../../definition/actions";

export type Recipients = Extract<
  AutomationAction,
  { type: "notify_members" }
>["recipients"];

/** What a run knows about the people around the task it acts on. */
export type RecipientSources = {
  assigneeId: string | null;
  createdBy: string | null;
  // Raw content of the triggering comment; null when a comment did not start the run.
  commentContent: string | null;
};

/**
 * Everyone the options name, once each. Membership is checked separately, so
 * a removed creator or a mention of an outsider is dropped there.
 */
export function recipientCandidates(
  recipients: Recipients,
  sources: RecipientSources,
): string[] {
  const ids = new Set(recipients.userIds);
  if (recipients.assignee && sources.assigneeId) ids.add(sources.assigneeId);
  if (recipients.originator && sources.createdBy) ids.add(sources.createdBy);
  if (recipients.mentioned)
    for (const id of parseMentionIds(sources.commentContent) ?? []) ids.add(id);
  return [...ids];
}
