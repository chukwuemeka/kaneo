import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { SaveAutomationInput } from "./types";

async function createAutomation(projectId: string, json: SaveAutomationInput) {
  const response = await client.automation.project[":projectId"].$post({
    param: { projectId },
    json,
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}

export default createAutomation;
