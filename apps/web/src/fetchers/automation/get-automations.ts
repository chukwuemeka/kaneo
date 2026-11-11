import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

async function getAutomations(projectId: string) {
  const response = await client.automation.project[":projectId"].$get({
    param: { projectId },
    query: {},
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}

export default getAutomations;
