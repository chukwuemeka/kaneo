import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

async function addTaskMember(taskId: string, userId: string) {
  const response = await client.task[":id"].members.$post({
    param: { id: taskId },
    json: { userId },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default addTaskMember;
