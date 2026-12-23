import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import {
  activityTable,
  projectTable,
  taskTable,
  userTable,
} from "../../database/schema";
import { publishEvent } from "../../events";
import createNotification from "../../notification/controllers/create-notification";
import { findInaccessibleProjectIds } from "../../project-access/find-inaccessible-project-ids";
import {
  assertAssetsAvailable,
  extractAssetIds,
} from "../../storage/cleanup-assets";
import { getTaskNotifyRecipients } from "../../task/get-task-notify-recipients";
import { lockTaskUpdateAccess } from "../../task/controllers/lock-task-update-access";
import { parseMentionIds } from "../../utils/parse-mentions";
import { notifyCommentMentions } from "./notify-comment-mentions";
import { withAutomationAttribution } from "../automation-attribution";

async function createComment(
  taskId: string,
  userId: string,
  content: string,
  options?: {
    external?: { userName: string; source: string };
    workspaceId?: string;
  },
) {
  const { external, workspaceId } = options ?? {};
  const { task, activity, user, notifyIds } = await db.transaction(
    async (tx) => {
      if (workspaceId) await lockTaskUpdateAccess(tx, workspaceId, userId);
      // Lock the project first, as project and task moves do. The comment and
      // its event must use the same scope even when a move is waiting.
      const [task] = await tx
        .select({
          assigneeId: taskTable.userId,
          columnId: taskTable.columnId,
          projectId: taskTable.projectId,
          title: taskTable.title,
          workspaceId: projectTable.workspaceId,
        })
        .from(projectTable)
        .innerJoin(taskTable, eq(taskTable.projectId, projectTable.id))
        .where(eq(taskTable.id, taskId))
        .for("share", { of: [projectTable, taskTable] });
      if (!task || (workspaceId && task.workspaceId !== workspaceId)) {
        throw new HTTPException(404, { message: "Task not found" });
      }
      if (
        workspaceId &&
        (await findInaccessibleProjectIds(userId, [task.projectId], tx)).length
      ) {
        throw new HTTPException(403, {
          message: "You don't have access to this project",
        });
      }

      await assertAssetsAvailable(tx, taskId, [...extractAssetIds(content)]);
      const [activity] = await tx
        .insert(activityTable)
        .values({
          taskId,
          type: "comment",
          userId,
          content,
          eventData: withAutomationAttribution(null),
          ...(external
            ? {
                externalUserName: external.userName,
                externalSource: external.source,
              }
            : {}),
        })
        .returning();
      if (!activity) {
        throw new HTTPException(500, { message: "Failed to create activity" });
      }

      const [user] = await tx
        .select({ name: userTable.name })
        .from(userTable)
        .where(eq(userTable.id, userId));

      // Read with the comment, so nothing is queried after the commit.
      const notifyIds = await getTaskNotifyRecipients(
        taskId,
        { assigneeId: task.assigneeId, columnId: task.columnId },
        tx,
      );

      return { task, activity, user, notifyIds };
    },
  );

  try {
    await publishEvent("comment.created", {
      ...activity,
      comment: `**${user?.name}** commented:\n> ${content}`,
      projectId: task.projectId,
      workspaceId: task.workspaceId,
    });
  } catch {
    console.error("Failed to publish comment.created event");
  }

  // Notify any workspace members @mentioned in the comment (not the author).
  const mentionedIds = (parseMentionIds(content) ?? []).filter(
    (id) => id !== userId,
  );
  await notifyCommentMentions({
    mentionedIds,
    task: {
      id: taskId,
      title: task.title,
      projectId: task.projectId,
      workspaceId: task.workspaceId,
    },
    mentionerName: user?.name ?? null,
  });

  // The assignee and card members hear about the comment, except the author
  // and anyone already notified because they were mentioned.
  const recipients = notifyIds.filter(
    (id) => id !== userId && !mentionedIds.includes(id),
  );
  for (const recipientId of recipients) {
    try {
      await createNotification({
        userId: recipientId,
        type: "task_comment",
        eventData: {
          taskTitle: task.title,
          commenterName: user?.name ?? null,
          commentPreview: content.slice(0, 160),
          projectId: task.projectId,
          workspaceId: task.workspaceId,
        },
        resourceId: taskId,
        resourceType: "task",
      });
    } catch {
      console.error("Failed to create assignee notification");
    }
  }

  return activity;
}

export default createComment;
