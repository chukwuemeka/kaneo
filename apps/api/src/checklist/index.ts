import {
  apiRouter,
  type BaseVariables,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import { requireWorkspacePermission } from "../utils/require-workspace-permission";
import { workspaceAccess } from "../utils/workspace-access-middleware";
import createChecklist from "./controllers/create-checklist";
import createChecklistItem from "./controllers/create-checklist-item";
import deleteChecklist from "./controllers/delete-checklist";
import deleteChecklistItem from "./controllers/delete-checklist-item";
import getChecklists from "./controllers/get-checklists";
import renameChecklist from "./controllers/rename-checklist";
import reorderChecklistItems from "./controllers/reorder-checklist-items";
import reorderChecklists from "./controllers/reorder-checklists";
import updateChecklistItem from "./controllers/update-checklist-item";
import { checklistListSchema } from "./response";
import {
  checklistItemParam,
  checklistParam,
  createChecklistBody,
  createChecklistItemBody,
  renameChecklistBody,
  reorderChecklistItemsBody,
  reorderChecklistsBody,
  taskIdParam,
  updateChecklistItemBody,
} from "./schema";

const tags = ["Checklists"];

function mutationResponses(notFound: string) {
  return {
    200: jsonResponse(
      "The task's checklists after the change",
      checklistListSchema,
    ),
    400: errorResponse("Invalid checklist data"),
    401: errorResponse("Unauthorized"),
    403: errorResponse("No permission to update the task"),
    404: errorResponse(notFound),
  };
}

const getChecklistsRoute = createRoute({
  method: "get",
  operationId: "getTaskChecklists",
  path: "/task/{taskId}",
  tags,
  summary: "Get task checklists",
  description: "Get every checklist on a task with its items, in order.",
  middleware: [
    workspaceAccess.fromTaskId("taskId"),
    requireWorkspacePermission({ task: ["read"] }),
  ] as const,
  request: { params: taskIdParam },
  responses: {
    200: jsonResponse("Checklists for the task", checklistListSchema),
    401: errorResponse("Unauthorized"),
    403: errorResponse("No access to the project, or missing read permission"),
    404: errorResponse("Task not found"),
  },
});

const createChecklistRoute = createRoute({
  method: "post",
  operationId: "createTaskChecklist",
  path: "/task/{taskId}",
  tags,
  summary: "Create a checklist",
  description: "Add an empty checklist to the end of the task's checklists.",
  middleware: [
    workspaceAccess.fromTaskId("taskId"),
    requireWorkspacePermission({ task: ["update"] }),
  ] as const,
  request: {
    params: taskIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: createChecklistBody } },
    },
  },
  responses: mutationResponses("Task not found"),
});

const reorderChecklistsRoute = createRoute({
  method: "put",
  operationId: "reorderTaskChecklists",
  path: "/task/{taskId}/order",
  tags,
  summary: "Reorder checklists",
  description: "Set the order of every checklist on the task.",
  middleware: [
    workspaceAccess.fromTaskId("taskId"),
    requireWorkspacePermission({ task: ["update"] }),
  ] as const,
  request: {
    params: taskIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: reorderChecklistsBody } },
    },
  },
  responses: mutationResponses("Task not found"),
});

const renameChecklistRoute = createRoute({
  method: "patch",
  operationId: "renameTaskChecklist",
  path: "/task/{taskId}/{checklistId}",
  tags,
  summary: "Rename a checklist",
  middleware: [
    workspaceAccess.fromTaskId("taskId"),
    requireWorkspacePermission({ task: ["update"] }),
  ] as const,
  request: {
    params: checklistParam,
    body: {
      required: true,
      content: { "application/json": { schema: renameChecklistBody } },
    },
  },
  responses: mutationResponses("Task or checklist not found"),
});

const deleteChecklistRoute = createRoute({
  method: "delete",
  operationId: "deleteTaskChecklist",
  path: "/task/{taskId}/{checklistId}",
  tags,
  summary: "Delete a checklist",
  description: "Delete a checklist and all of its items.",
  middleware: [
    workspaceAccess.fromTaskId("taskId"),
    requireWorkspacePermission({ task: ["update"] }),
  ] as const,
  request: { params: checklistParam },
  responses: mutationResponses("Task or checklist not found"),
});

const createItemRoute = createRoute({
  method: "post",
  operationId: "createTaskChecklistItem",
  path: "/task/{taskId}/{checklistId}/item",
  tags,
  summary: "Add a checklist item",
  description: "Add an incomplete item to the end of the checklist.",
  middleware: [
    workspaceAccess.fromTaskId("taskId"),
    requireWorkspacePermission({ task: ["update"] }),
  ] as const,
  request: {
    params: checklistParam,
    body: {
      required: true,
      content: { "application/json": { schema: createChecklistItemBody } },
    },
  },
  responses: mutationResponses("Task or checklist not found"),
});

const reorderItemsRoute = createRoute({
  method: "put",
  operationId: "reorderTaskChecklistItems",
  path: "/task/{taskId}/{checklistId}/item-order",
  tags,
  summary: "Reorder checklist items",
  description: "Set the order of every item in the checklist.",
  middleware: [
    workspaceAccess.fromTaskId("taskId"),
    requireWorkspacePermission({ task: ["update"] }),
  ] as const,
  request: {
    params: checklistParam,
    body: {
      required: true,
      content: { "application/json": { schema: reorderChecklistItemsBody } },
    },
  },
  responses: mutationResponses("Task or checklist not found"),
});

const updateItemRoute = createRoute({
  method: "patch",
  operationId: "updateTaskChecklistItem",
  path: "/task/{taskId}/{checklistId}/item/{itemId}",
  tags,
  summary: "Update a checklist item",
  description: "Rename an item, or mark it complete or incomplete.",
  middleware: [
    workspaceAccess.fromTaskId("taskId"),
    requireWorkspacePermission({ task: ["update"] }),
  ] as const,
  request: {
    params: checklistItemParam,
    body: {
      required: true,
      content: { "application/json": { schema: updateChecklistItemBody } },
    },
  },
  responses: mutationResponses("Task, checklist or item not found"),
});

const deleteItemRoute = createRoute({
  method: "delete",
  operationId: "deleteTaskChecklistItem",
  path: "/task/{taskId}/{checklistId}/item/{itemId}",
  tags,
  summary: "Delete a checklist item",
  middleware: [
    workspaceAccess.fromTaskId("taskId"),
    requireWorkspacePermission({ task: ["update"] }),
  ] as const,
  request: { params: checklistItemParam },
  responses: mutationResponses("Task, checklist or item not found"),
});

const checklist = apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(getChecklistsRoute, async (c) => {
    const { taskId } = c.req.valid("param");
    return c.json(await getChecklists(taskId), 200);
  })
  .openapi(createChecklistRoute, async (c) => {
    const { taskId } = c.req.valid("param");
    const { title } = c.req.valid("json");
    return c.json(
      await createChecklist({ taskId, title, userId: c.get("userId") }),
      200,
    );
  })
  .openapi(reorderChecklistsRoute, async (c) => {
    const { taskId } = c.req.valid("param");
    const { checklistIds } = c.req.valid("json");
    return c.json(
      await reorderChecklists({
        taskId,
        checklistIds,
        userId: c.get("userId"),
      }),
      200,
    );
  })
  .openapi(renameChecklistRoute, async (c) => {
    const { taskId, checklistId } = c.req.valid("param");
    const { title } = c.req.valid("json");
    return c.json(
      await renameChecklist({
        taskId,
        checklistId,
        title,
        userId: c.get("userId"),
      }),
      200,
    );
  })
  .openapi(deleteChecklistRoute, async (c) => {
    const { taskId, checklistId } = c.req.valid("param");
    return c.json(
      await deleteChecklist({ taskId, checklistId, userId: c.get("userId") }),
      200,
    );
  })
  .openapi(createItemRoute, async (c) => {
    const { taskId, checklistId } = c.req.valid("param");
    const { title } = c.req.valid("json");
    return c.json(
      await createChecklistItem({
        taskId,
        checklistId,
        title,
        userId: c.get("userId"),
      }),
      200,
    );
  })
  .openapi(reorderItemsRoute, async (c) => {
    const { taskId, checklistId } = c.req.valid("param");
    const { itemIds } = c.req.valid("json");
    return c.json(
      await reorderChecklistItems({
        taskId,
        checklistId,
        itemIds,
        userId: c.get("userId"),
      }),
      200,
    );
  })
  .openapi(updateItemRoute, async (c) => {
    const { taskId, checklistId, itemId } = c.req.valid("param");
    const { title, isCompleted } = c.req.valid("json");
    return c.json(
      await updateChecklistItem({
        taskId,
        checklistId,
        itemId,
        title,
        isCompleted,
        userId: c.get("userId"),
      }),
      200,
    );
  })
  .openapi(deleteItemRoute, async (c) => {
    const { taskId, checklistId, itemId } = c.req.valid("param");
    return c.json(
      await deleteChecklistItem({
        taskId,
        checklistId,
        itemId,
        userId: c.get("userId"),
      }),
      200,
    );
  });

export default checklist;
