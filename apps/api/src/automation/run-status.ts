export const AUTOMATION_RUN_STATUSES = [
  "succeeded",
  "failed",
  "skipped",
  "loop_stopped",
] as const;

export type AutomationRunStatus = (typeof AUTOMATION_RUN_STATUSES)[number];

export type AutomationStepResult = {
  index: number;
  type: string;
  // Set on board runs, where each task gets its own sequence of steps.
  taskId?: string;
  status: "succeeded" | "failed" | "skipped";
  error?: string;
};
