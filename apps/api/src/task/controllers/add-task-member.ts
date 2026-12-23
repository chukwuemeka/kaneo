import { HTTPException } from "hono/http-exception";
import createActivities from "../../activity/controllers/create-activities";
import { taskMemberTable, userTable } from "../../database/schema";
import { eq } from "drizzle-orm";
import { publishEvent } from "../../events";
import {
  assertAssignableUser,
  getProjectWorkspaceId,
} from "../../utils/assert-assignable-user";
import { withLockedTask } from "./with-locked-task";

/**
 * Adds a member to a task and says whether anything changed. Adding an
 * existing member changes nothing.
 */
async function addTaskMember({
  id,
  userId,
  currentUserId,
  publish = true,
}: {
  id: string;
  userId: string;
  currentUserId: string;
  // Callers adding several people publish one refresh themselves.
  publish?: boolean;
}) {
  const {
    before: task,
    after: added,
    workspaceId,
  } = await withLockedTask(id, async (tx, task) => {
    try {
      await assertAssignableUser(
        userId,
        await getProjectWorkspaceId(task.projectId, tx),
        task.projectId,
        tx,
      );
    } catch (error) {
      if (error instanceof HTTPException && error.status === 403) {
        throw new HTTPException(400, { message: error.message });
      }
      throw error;
    }

    const inserted = await tx
      .insert(taskMemberTable)
      .values({ taskId: id, userId, addedBy: currentUserId })
      .onConflictDoNothing()
      .returning({ userId: taskMemberTable.userId });
    if (inserted.length === 0) return false;

    const [member] = await tx
      .select({ name: userTable.name })
      .from(userTable)
      .where(eq(userTable.id, userId))
      .limit(1);
    await createActivities(
      [
        {
          taskId: id,
          type: "member_added",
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
    return true;
  });

  if (added && publish) {
    await publishEvent("task.updated", {
      taskId: id,
      projectId: task.projectId,
      workspaceId,
      title: task.title,
      status: task.status,
      userId: currentUserId,
    });
  }
  return { added, task, workspaceId };
}

export default addTaskMember;
