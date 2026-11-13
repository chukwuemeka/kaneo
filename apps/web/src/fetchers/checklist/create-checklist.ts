import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

export default async function createChecklist({
  taskId,
  title,
}: {
  taskId: string;
  title: string;
}) {
  const response = await client.checklist.task[":taskId"].$post({
    param: { taskId },
    json: { title },
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}
