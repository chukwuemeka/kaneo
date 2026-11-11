import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

async function setAutomationEnabled(id: string, enabled: boolean) {
  const response = await client.automation[":id"].enabled.$put({
    param: { id },
    json: { enabled },
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}

export default setAutomationEnabled;
