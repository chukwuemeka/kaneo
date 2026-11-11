import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

async function reorderAutomations(
  projectId: string,
  automations: { id: string; position: number }[],
) {
  const response = await client.automation.project[":projectId"].reorder.$put({
    param: { projectId },
    json: { automations },
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}

export default reorderAutomations;
