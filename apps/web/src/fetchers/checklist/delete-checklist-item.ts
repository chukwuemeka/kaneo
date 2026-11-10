import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

export default async function deleteChecklistItem({
  taskId,
  checklistId,
  itemId,
}: {
  taskId: string;
  checklistId: string;
  itemId: string;
}) {
  const response = await client.checklist.task[":taskId"][":checklistId"].item[
    ":itemId"
  ].$delete({ param: { taskId, checklistId, itemId } });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}
