import { and, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import createActivities from "../../activity/controllers/create-activities";
import { taskMemberTable, userTable } from "../../database/schema";
import { publishEvent } from "../../events";
import { withLockedTask } from "./with-locked-task";

/** Removes a member from a task; 404 when the user is not a member. */
async function removeTaskMember({
  id,
  userId,
  currentUserId,
}: {
  id: string;
  userId: string;
  currentUserId: string;
}) {
  const { before: task, workspaceId } = await withLockedTask(id, async (tx) => {
    const removed = await tx
      .delete(taskMemberTable)
      .where(
        and(eq(taskMemberTable.taskId, id), eq(taskMemberTable.userId, userId)),
      )
      .returning({ userId: taskMemberTable.userId });
    if (removed.length === 0) {
      throw new HTTPException(404, { message: "Task member not found" });
    }

    const [member] = await tx
      .select({ name: userTable.name })
      .from(userTable)
      .where(eq(userTable.id, userId))
      .limit(1);
    await createActivities(
      [
        {
          taskId: id,
          type: "member_removed",
          userId: currentUserId,
          content: null,
          eventData: {
            memberId: userId,
            memberName: member?.name,
            isSelf: userId === currentUserId,
          },
        },
      ],
      tx,
    );
  });

  await publishEvent("task.updated", {
    taskId: id,
    projectId: task.projectId,
    workspaceId,
    title: task.title,
    status: task.status,
    userId: currentUserId,
  });
}

export default removeTaskMember;
