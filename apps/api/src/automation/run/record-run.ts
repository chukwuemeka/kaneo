import db from "../../database";
import { automationRunTable } from "../../database/schema";
import type { AutomationRunStatus, AutomationStepResult } from "../run-status";

export type RunRecord = {
  automationId: string;
  taskId: string | null;
  triggeredByUserId: string | null;
  triggerEvent: string | null;
  taskCount: number | null;
  status: AutomationRunStatus;
  stepResults: AutomationStepResult[];
  error: string | null;
};

export async function recordRun(run: RunRecord): Promise<string> {
  const [row] = await db
    .insert(automationRunTable)
    .values(run)
    .returning({ id: automationRunTable.id });
  if (!row) throw new Error("Failed to record automation run");
  return row.id;
}
