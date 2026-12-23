import { HTTPException } from "hono/http-exception";
import { publishEvent } from "../../../events";
import addTaskMember from "../../../task/controllers/add-task-member";
import type { AutomationAction } from "../../definition/actions";
import { type ActionExecutor, SUCCEEDED } from "../types";

type Action = Extract<AutomationAction, { type: "add_members" }>;

export const addMembers: ActionExecutor<Action> = {
  permissions: () => ({ task: ["update"] }),
  async execute(
    action,
    { task, actingUserId, runnerUserId, triggeredByUserId },
  ) {
    const wanted = new Set(action.users);
    const skipped: string[] = [];
    if (action.actor) {
      const actorId = runnerUserId ?? triggeredByUserId;
      if (actorId) wanted.add(actorId);
      else skipped.push("the actor (none for this run)");
    }
    if (action.originator) {
      if (task.createdBy) wanted.add(task.createdBy);
      else skipped.push("the task creator (unknown)");
    }

    let added = 0;
    let lastTask: { projectId: string; title: string; status: string } | null =
      null;
    let workspaceId = "";
    for (const userId of wanted) {
      try {
        // The same membership and project-access checks as the card endpoint.
        const result = await addTaskMember({
          id: task.id,
          userId,
          currentUserId: actingUserId,
          publish: false,
        });
        if (result.added) {
          added += 1;
          lastTask = result.task;
          workspaceId = result.workspaceId;
        }
      } catch (error) {
        if (error instanceof HTTPException && error.status === 400) {
          skipped.push(userId);
          continue;
        }
        throw error;
      }
    }

    if (lastTask) {
      await publishEvent("task.updated", {
        taskId: task.id,
        projectId: lastTask.projectId,
        workspaceId,
        title: lastTask.title,
        status: lastTask.status,
        userId: actingUserId,
      });
    }

    const note =
      skipped.length > 0
        ? `Skipped (no access or unavailable): ${skipped.join(", ")}`
        : undefined;
    if (added === 0 && skipped.length === 0)
      return { status: "skipped", reason: "Already members" };
    if (added === 0 && note) return { status: "skipped", reason: note };
    return note ? { status: "succeeded", note } : SUCCEEDED;
  },
};
