import db from "../../database";
import { activityTable } from "../../database/schema";
import { withAutomationAttribution } from "../automation-attribution";

async function createActivity(
  taskId: string,
  type: string,
  userId: string,
  content: string | null,
  eventData?: Record<string, unknown> | null,
) {
  const [activity] = await db
    .insert(activityTable)
    .values({
      taskId,
      type,
      userId,
      content,
      eventData: withAutomationAttribution(eventData),
    })
    .returning();
  return activity;
}

export default createActivity;
