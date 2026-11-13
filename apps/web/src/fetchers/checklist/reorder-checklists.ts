import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

export default async function reorderChecklists({
  taskId,
  checklistIds,
}: {
  taskId: string;
  checklistIds: string[];
}) {
  const response = await client.checklist.task[":taskId"].order.$put({
    param: { taskId },
    json: { checklistIds },
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}
