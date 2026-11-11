import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { AutomationRunStatus } from "./types";

export type AutomationRunFilters = {
  automationId?: string;
  status?: AutomationRunStatus;
};

export const AUTOMATION_RUN_PAGE_SIZE = 25;

async function getAutomationRuns(
  projectId: string,
  filters: AutomationRunFilters,
  before?: string,
) {
  const response = await client.automation.project[":projectId"].runs.$get({
    param: { projectId },
    query: {
      ...(filters.automationId ? { automationId: filters.automationId } : {}),
      ...(filters.status ? { status: filters.status } : {}),
      ...(before ? { before } : {}),
      limit: String(AUTOMATION_RUN_PAGE_SIZE),
    },
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}

export default getAutomationRuns;
