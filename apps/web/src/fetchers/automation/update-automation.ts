import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { SaveAutomationInput } from "./types";

async function updateAutomation(id: string, json: SaveAutomationInput) {
  const response = await client.automation[":id"].$put({
    param: { id },
    json,
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}

export default updateAutomation;
