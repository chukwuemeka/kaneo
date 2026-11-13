import { nullableResponseTimestamp, responseTimestamp, z } from "../openapi";

export const checklistItemSchema = z
  .object({
    id: z.string(),
    checklistId: z.string(),
    title: z.string(),
    isCompleted: z.boolean(),
    position: z.number().int(),
    completedAt: nullableResponseTimestamp,
    createdAt: responseTimestamp,
    updatedAt: responseTimestamp,
  })
  .openapi("ChecklistItem");

export const checklistSchema = z
  .object({
    id: z.string(),
    taskId: z.string(),
    title: z.string(),
    position: z.number().int(),
    createdAt: responseTimestamp,
    updatedAt: responseTimestamp,
    items: z.array(checklistItemSchema),
  })
  .openapi("Checklist");

export const checklistListSchema = z
  .array(checklistSchema)
  .openapi("ChecklistList", {
    description: "Every checklist on the task, ordered, with ordered items.",
  });
