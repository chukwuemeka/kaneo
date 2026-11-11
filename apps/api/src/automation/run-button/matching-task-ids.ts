import { evaluateConditions } from "../evaluate-conditions";
import { loadConditionTasks } from "../run/load-condition-task";
import { loadProjectTasks } from "../run/run-queries";

/** The board tasks whose conditions match, as the runner would evaluate them. */
export async function matchingTaskIds(
  automation: {
    projectId: string;
    conditions: Parameters<typeof evaluateConditions>[1];
  },
  taskIds: string[],
  workspaceId: string,
  userId: string,
  now: Date,
): Promise<string[]> {
  const tasks = await loadProjectTasks(taskIds, automation.projectId);
  if (automation.conditions.length === 0) return tasks.map((t) => t.id);
  const subjects = await loadConditionTasks(tasks, workspaceId);
  const matching: string[] = [];
  for (const task of tasks) {
    const subject = subjects.get(task.id);
    if (
      subject &&
      evaluateConditions(subject, automation.conditions, {
        now,
        triggeredByUserId: userId,
        triggeredByAutomation: false,
      })
    )
      matching.push(task.id);
  }
  return matching;
}
