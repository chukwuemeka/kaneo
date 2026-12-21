const EVENT_LABELS: Record<string, string> = {
  branch_push: "Branch pushed",
  pr_opened: "Pull request opened",
  pr_merged: "Pull request merged",
  issue_opened: "Issue opened",
  issue_closed: "Issue closed",
  issue_reopened: "Issue reopened",
};

const PROVIDER_LABELS: Record<string, string> = {
  github: "GitHub",
  gitea: "Gitea",
  gitlab: "GitLab",
  tangled: "Tangled",
};

// Name for an automation converted from a workflow rule, e.g.
// "Pull request merged (GitHub) → Done".
export function workflowRuleName(
  integrationType: string,
  eventType: string,
  columnName: string | null,
) {
  const event = EVENT_LABELS[eventType] ?? eventType;
  const provider = PROVIDER_LABELS[integrationType] ?? integrationType;
  return `${event} (${provider}) → ${columnName ?? "column"}`;
}
