import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { Checklist } from "@/types/checklist";

export default async function getChecklists(
  taskId: string,
): Promise<Checklist[]> {
  const response = await client.checklist.task[":taskId"].$get({
    param: { taskId },
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}
