import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

export default async function createChecklistItem({
  taskId,
  checklistId,
  title,
}: {
  taskId: string;
  checklistId: string;
  title: string;
}) {
  const response = await client.checklist.task[":taskId"][
    ":checklistId"
  ].item.$post({ param: { taskId, checklistId }, json: { title } });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}
