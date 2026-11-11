import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { RunAutomationTarget } from "./types";

async function countBoardMatches(id: string, target: RunAutomationTarget) {
  const response = await client.automation[":id"]["match-count"].$post({
    param: { id },
    json: target,
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}

export default countBoardMatches;
