import { z } from "../openapi";

export const MAX_CHECKLISTS_PER_TASK = 20;
export const MAX_ITEMS_PER_CHECKLIST = 200;

export const taskIdParam = z.object({ taskId: z.string() });
export const checklistParam = taskIdParam.extend({ checklistId: z.string() });
export const checklistItemParam = checklistParam.extend({ itemId: z.string() });

const checklistTitle = z.string().trim().min(1).max(200);
const itemTitle = z.string().trim().min(1).max(500);

export const createChecklistBody = z.object({
  title: checklistTitle.describe("Checklist name, such as `Launch steps`"),
});

export const renameChecklistBody = z.object({ title: checklistTitle });

export const reorderChecklistsBody = z.object({
  checklistIds: z
    .array(z.string())
    .max(MAX_CHECKLISTS_PER_TASK)
    .describe("Every checklist id on the task, in the new order"),
});

export const createChecklistItemBody = z.object({ title: itemTitle });

export const updateChecklistItemBody = z
  .object({
    title: itemTitle.optional(),
    isCompleted: z.boolean().optional(),
  })
  .refine(
    (body) => body.title !== undefined || body.isCompleted !== undefined,
    {
      message: "Provide a title or isCompleted to update",
    },
  );

export const reorderChecklistItemsBody = z.object({
  itemIds: z
    .array(z.string())
    .max(MAX_ITEMS_PER_CHECKLIST)
    .describe("Every item id in the checklist, in the new order"),
});
