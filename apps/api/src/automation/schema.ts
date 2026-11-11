import { z } from "../openapi";
import { actionsSchema, conditionsSchema, triggerSchema } from "./definition";
import { AUTOMATION_KINDS } from "./definition/triggers";
import { AUTOMATION_RUN_STATUSES } from "./run-status";

export const projectIdParam = z.object({ projectId: z.string() });

export const automationParam = z.object({ id: z.string() });

const nameSchema = z.string().trim().min(1).max(200);

export const listAutomationsQuery = z.object({
  kind: z.enum(AUTOMATION_KINDS).optional().openapi({
    description: "Only return automations of this kind.",
  }),
});

export const createAutomationBody = z.object({
  name: nameSchema,
  enabled: z.boolean().optional(),
  trigger: triggerSchema,
  conditions: conditionsSchema.optional(),
  actions: actionsSchema,
});

export const updateAutomationBody = z
  .object({
    name: nameSchema.optional(),
    enabled: z.boolean().optional(),
    trigger: triggerSchema.optional(),
    conditions: conditionsSchema.optional(),
    actions: actionsSchema.optional(),
  })
  .openapi({
    description:
      "Omitted fields are left unchanged. The merged trigger, conditions and actions are validated together.",
  });

export const setAutomationEnabledBody = z.object({ enabled: z.boolean() });

export const reorderAutomationsBody = z.object({
  automations: z
    .array(z.object({ id: z.string(), position: z.number().int() }))
    .max(500)
    .openapi({
      description:
        "Every automation keeps its new position. Automations from another project are rejected.",
    }),
});

export const listRunsQuery = z.object({
  automationId: z.string().optional().openapi({
    description: "Only return runs of this automation.",
  }),
  status: z.enum(AUTOMATION_RUN_STATUSES).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  before: z.string().optional().openapi({
    description:
      "Run id cursor: return runs older than this run. Pass the last id of the previous page.",
  }),
});

export const runAutomationBody = z
  .object({
    taskId: z.string().optional().openapi({
      description: "Card buttons: the task to run on.",
    }),
    taskIds: z.array(z.string()).max(5000).optional().openapi({
      description:
        "Board buttons: run on these tasks. More than 500 is rejected. Tasks from another project are rejected.",
    }),
    filter: z
      .object({
        columnId: z.string().optional(),
        labelId: z.string().optional(),
        assigneeId: z.string().optional(),
      })
      .optional()
      .openapi({
        description:
          "Board buttons: the board's active filter. Omit both taskIds and filter to run on every task on the board. More than 500 matches is rejected.",
      }),
  })
  .openapi("RunAutomationBody");
