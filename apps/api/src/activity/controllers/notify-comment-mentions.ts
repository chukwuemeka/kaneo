import createNotification from "../../notification/controllers/create-notification";

/**
 * Sends a mention notification to each id. Membership, project access and
 * the person's notification preferences are enforced by createNotification;
 * one failed delivery must not stop the others.
 */
export async function notifyCommentMentions({
  mentionedIds,
  task,
  mentionerName,
}: {
  mentionedIds: string[];
  task: {
    id: string;
    title: string;
    projectId: string;
    workspaceId: string;
  };
  mentionerName: string | null;
}) {
  for (const mentionedId of mentionedIds) {
    try {
      await createNotification({
        userId: mentionedId,
        type: "task_mention",
        eventData: {
          taskTitle: task.title,
          mentionerName,
          projectId: task.projectId,
          workspaceId: task.workspaceId,
        },
        resourceId: task.id,
        resourceType: "task",
      });
    } catch {
      console.error("Failed to create mention notification");
    }
  }
}
