import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { ButtonKind } from "./types";

async function getButtons(projectId: string, kind: ButtonKind) {
  const response = await client.automation.project[":projectId"].$get({
    param: { projectId },
    query: { kind },
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}

export default getButtons;
