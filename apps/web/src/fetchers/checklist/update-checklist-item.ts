import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

export default async function updateChecklistItem({
  taskId,
  checklistId,
  itemId,
  title,
  isCompleted,
}: {
  taskId: string;
  checklistId: string;
  itemId: string;
  title?: string;
  isCompleted?: boolean;
}) {
  const response = await client.checklist.task[":taskId"][":checklistId"].item[
    ":itemId"
  ].$patch({
    param: { taskId, checklistId, itemId },
    json: { title, isCompleted },
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}
