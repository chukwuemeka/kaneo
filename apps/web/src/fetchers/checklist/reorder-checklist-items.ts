import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

export default async function reorderChecklistItems({
  taskId,
  checklistId,
  itemIds,
}: {
  taskId: string;
  checklistId: string;
  itemIds: string[];
}) {
  const response = await client.checklist.task[":taskId"][":checklistId"][
    "item-order"
  ].$put({ param: { taskId, checklistId }, json: { itemIds } });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}
