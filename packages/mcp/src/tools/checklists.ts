import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import type { ToolClient } from "./register.js";

type RegisterTool = <S extends z.ZodObject>(
  name: string,
  config: { description: string; inputSchema: S },
  callback: (args: z.output<S>) => Promise<CallToolResult>,
) => unknown;

const id = z.string().trim().min(1);
const checklistTitle = z.string().trim().min(1).max(200);
const itemTitle = z.string().trim().min(1).max(500);

// Every checklist route returns the task's full checklist list, so each tool
// result shows the checklists as they are after the change.
export function registerChecklistTools(
  registerTool: RegisterTool,
  client: ToolClient,
  run: (fn: () => Promise<unknown>) => Promise<CallToolResult>,
): void {
  const path = (taskId: string, ...rest: string[]) =>
    `/api/checklist/task/${[taskId, ...rest].map(encodeURIComponent).join("/")}`;
  const send = (url: string, method: string, body?: unknown) =>
    run(() =>
      client.json(url, {
        method,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      }),
    );

  registerTool(
    "get_task_checklists",
    {
      description:
        "List a task's checklists with their items, in order, including completion state.",
      inputSchema: z.object({ taskId: id }),
    },
    async ({ taskId }) => send(path(taskId), "GET"),
  );

  registerTool(
    "create_task_checklist",
    {
      description: "Add an empty checklist to the end of a task's checklists.",
      inputSchema: z.object({ taskId: id, title: checklistTitle }),
    },
    async ({ taskId, title }) => send(path(taskId), "POST", { title }),
  );

  registerTool(
    "rename_task_checklist",
    {
      description: "Rename a checklist on a task.",
      inputSchema: z.object({
        taskId: id,
        checklistId: id,
        title: checklistTitle,
      }),
    },
    async ({ taskId, checklistId, title }) =>
      send(path(taskId, checklistId), "PATCH", { title }),
  );

  registerTool(
    "delete_task_checklist",
    {
      description: "Delete a checklist and all of its items.",
      inputSchema: z.object({ taskId: id, checklistId: id }),
    },
    async ({ taskId, checklistId }) =>
      send(path(taskId, checklistId), "DELETE"),
  );

  registerTool(
    "reorder_task_checklists",
    {
      description:
        "Set the order of a task's checklists. List every checklist id once.",
      inputSchema: z.object({ taskId: id, checklistIds: z.array(id) }),
    },
    async ({ taskId, checklistIds }) =>
      send(path(taskId, "order"), "PUT", { checklistIds }),
  );

  registerTool(
    "add_checklist_item",
    {
      description: "Add an incomplete item to the end of a checklist.",
      inputSchema: z.object({ taskId: id, checklistId: id, title: itemTitle }),
    },
    async ({ taskId, checklistId, title }) =>
      send(path(taskId, checklistId, "item"), "POST", { title }),
  );

  registerTool(
    "update_checklist_item",
    {
      description:
        "Rename a checklist item, or mark it complete or incomplete with isCompleted.",
      inputSchema: z
        .object({
          taskId: id,
          checklistId: id,
          itemId: id,
          title: itemTitle.optional(),
          isCompleted: z.boolean().optional(),
        })
        .refine(
          (args) => args.title !== undefined || args.isCompleted !== undefined,
          { message: "Provide title or isCompleted" },
        ),
    },
    async ({ taskId, checklistId, itemId, title, isCompleted }) =>
      send(path(taskId, checklistId, "item", itemId), "PATCH", {
        title,
        isCompleted,
      }),
  );

  registerTool(
    "delete_checklist_item",
    {
      description: "Delete an item from a checklist.",
      inputSchema: z.object({ taskId: id, checklistId: id, itemId: id }),
    },
    async ({ taskId, checklistId, itemId }) =>
      send(path(taskId, checklistId, "item", itemId), "DELETE"),
  );

  registerTool(
    "reorder_checklist_items",
    {
      description:
        "Set the order of a checklist's items. List every item id once.",
      inputSchema: z.object({
        taskId: id,
        checklistId: id,
        itemIds: z.array(id),
      }),
    },
    async ({ taskId, checklistId, itemIds }) =>
      send(path(taskId, checklistId, "item-order"), "PUT", { itemIds }),
  );
}
