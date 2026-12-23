import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

async function duplicateTask({
  taskId,
  title,
  destinationProjectId,
  destinationColumnId,
}: {
  taskId: string;
  title?: string;
  destinationProjectId?: string;
  destinationColumnId?: string;
}) {
  const response = await client.task.duplicate[":id"].$post({
    param: { id: taskId },
    json: { title, destinationProjectId, destinationColumnId },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  const data = await response.json();

  return data;
}

export default duplicateTask;
