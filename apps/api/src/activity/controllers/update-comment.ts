import { eq } from "drizzle-orm";
import db from "../../database";
import { projectTable, taskTable, userTable } from "../../database/schema";
import { publishEvent } from "../../events";
import { parseMentionIds } from "../../utils/parse-mentions";
import { mutateComment } from "./mutate-comment";
import { notifyCommentMentions } from "./notify-comment-mentions";

// Only people the edit newly mentions: kept mentions were notified when they
// were added and removing one sends nothing. An unreadable version on either
// side cannot be compared, so it notifies nobody.
async function notifyNewMentions(
  userId: string,
  taskId: string,
  before: string | null,
  after: string,
) {
  const previous = parseMentionIds(before);
  const next = parseMentionIds(after);
  if (!previous || !next) return;
  const mentionedIds = next.filter(
    (id) => id !== userId && !previous.includes(id),
  );
  if (mentionedIds.length === 0) return;
  const [[task], [user]] = await Promise.all([
    db
      .select({
        title: taskTable.title,
        projectId: taskTable.projectId,
        workspaceId: projectTable.workspaceId,
      })
      .from(taskTable)
      .innerJoin(projectTable, eq(taskTable.projectId, projectTable.id))
      .where(eq(taskTable.id, taskId)),
    db
      .select({ name: userTable.name })
      .from(userTable)
      .where(eq(userTable.id, userId)),
  ]);
  if (!task) return;
  await notifyCommentMentions({
    mentionedIds,
    task: { id: taskId, ...task },
    mentionerName: user?.name ?? null,
  });
}

async function updateComment(
  userId: string,
  id: string,
  content: string,
  workspaceId: string,
) {
  const { activity, projectId, taskId, previousContent } = await mutateComment(
    userId,
    id,
    content,
    workspaceId,
  );
  // An edit keeps its own event: it must not start comment.created rules.
  await publishEvent("comment.updated", { ...activity, projectId, userId });
  try {
    await notifyNewMentions(userId, taskId, previousContent, content);
  } catch {
    console.error("Failed to notify newly mentioned members");
  }
  return activity;
}

export default updateComment;
