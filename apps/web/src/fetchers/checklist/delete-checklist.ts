import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

export default async function deleteChecklist({
  taskId,
  checklistId,
}: {
  taskId: string;
  checklistId: string;
}) {
  const response = await client.checklist.task[":taskId"][
    ":checklistId"
  ].$delete({ param: { taskId, checklistId } });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}
