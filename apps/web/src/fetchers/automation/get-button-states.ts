import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

async function getButtonStates(projectId: string) {
  const response = await client.automation.project[":projectId"][
    "button-states"
  ].$get({ param: { projectId } });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}

export default getButtonStates;
