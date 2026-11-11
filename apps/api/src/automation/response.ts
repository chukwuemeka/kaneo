import { responseTimestamp, z } from "../openapi";
import { actionsSchema, conditionsSchema, triggerSchema } from "./definition";
import { AUTOMATION_KINDS } from "./definition/triggers";
import { AUTOMATION_RUN_STATUSES } from "./run-status";

export const automationSchema = z
  .object({
    id: z.string(),
    projectId: z.string(),
    name: z.string(),
    kind: z.enum(AUTOMATION_KINDS),
    enabled: z.boolean(),
    position: z.number(),
    trigger: triggerSchema,
    conditions: conditionsSchema,
    actions: actionsSchema,
    createdBy: z.string().nullable(),
    createdAt: responseTimestamp,
    updatedAt: responseTimestamp,
  })
  .openapi("Automation");

export const automationListSchema = z.array(automationSchema);

export const automationListItemSchema = automationSchema
  .extend({
    lastRunStatus: z.enum(AUTOMATION_RUN_STATUSES).nullable().openapi({
      description: "Status of the newest run, or null if it never ran.",
    }),
    lastRunAt: responseTimestamp.nullable(),
  })
  .openapi("AutomationListItem");

export const automationRunSchema = z
  .object({
    id: z.string(),
    automationId: z.string(),
    automationName: z.string(),
    taskId: z.string().nullable(),
    taskNumber: z.number().nullable(),
    triggeredByUserId: z.string().nullable(),
    triggeredByName: z.string().nullable(),
    triggerEvent: z.string().nullable(),
    status: z.enum(AUTOMATION_RUN_STATUSES),
    stepResults: z.array(
      z.object({
        index: z.number(),
        type: z.string(),
        status: z.enum(["succeeded", "failed", "skipped"]),
        error: z.string().optional(),
      }),
    ),
    error: z.string().nullable(),
    taskCount: z.number().nullable(),
    createdAt: responseTimestamp,
    updatedAt: responseTimestamp,
  })
  .openapi("AutomationRun");

export const automationRunListSchema = z.array(automationRunSchema);

export const automationRunSummarySchema = z
  .object({
    runId: z.string().nullable(),
    status: z.enum(AUTOMATION_RUN_STATUSES),
    taskCount: z.number().openapi({
      description: "Tasks the run processed.",
    }),
    stepResults: z.array(
      z.object({
        index: z.number(),
        type: z.string(),
        status: z.enum(["succeeded", "failed", "skipped"]),
        taskId: z.string().optional(),
        error: z.string().optional(),
      }),
    ),
    error: z.string().nullable(),
  })
  .openapi("AutomationRunSummary");

export const buttonStateListSchema = z.array(
  z
    .object({
      automationId: z.string(),
      canRun: z.boolean(),
      reason: z.enum(["disabled", "unsupported", "permission"]).nullable(),
      blockedActionIndex: z.number().nullable(),
    })
    .openapi("AutomationButtonState"),
);

export const boardMatchCountSchema = z
  .object({
    taskCount: z.number().openapi({
      description: "Board tasks the run would look at.",
    }),
    matchingCount: z.number().openapi({
      description:
        "Of those, tasks whose conditions match: the run changes these.",
    }),
  })
  .openapi("AutomationBoardMatchCount");
