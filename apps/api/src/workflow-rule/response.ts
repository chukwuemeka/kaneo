import { responseTimestamp, z } from "../openapi";

export const workflowRuleSchema = z
  .object({
    id: z.string(),
    projectId: z.string(),
    integrationType: z.string().openapi({
      description: "The integration that emits the event, e.g. `github`.",
    }),
    eventType: z.string().openapi({
      description:
        "The Kaneo event that triggers the move: `branch_push`, `pr_opened`, `pr_merged`, `issue_opened`, `issue_closed` or `issue_reopened`.",
    }),
    columnId: z.string().openapi({
      description: "The column tasks are moved to when the event fires.",
    }),
    enabled: z.boolean().openapi({
      description:
        "Disabled rules do not move tasks. Saving the rule re-enables it.",
    }),
    columnName: z.string().nullable(),
    columnSlug: z.string().nullable(),
    createdAt: responseTimestamp,
    updatedAt: responseTimestamp,
  })
  .openapi("WorkflowRule");

export const workflowRuleListSchema = z.array(workflowRuleSchema);

export const workflowRuleRowSchema = z
  .object({
    id: z.string(),
    projectId: z.string(),
    integrationType: z.string(),
    eventType: z.string(),
    columnId: z.string(),
    enabled: z.boolean(),
    createdAt: responseTimestamp,
    updatedAt: responseTimestamp,
  })
  .openapi("WorkflowRuleRow");
