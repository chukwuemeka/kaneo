import {
  apiRouter,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import { requireWorkspacePermission } from "../utils/require-workspace-permission";
import { workspaceAccess } from "../utils/workspace-access-middleware";
import createColumn from "./controllers/create-column";
import deleteColumn from "./controllers/delete-column";
import getColumns from "./controllers/get-columns";
import setColumnWatch from "./controllers/set-column-watch";
import sortColumn from "./controllers/sort-column";
import reorderColumns from "./controllers/reorder-columns";
import updateColumn from "./controllers/update-column";
import {
  columnListSchema,
  columnSchema,
  columnWatchSchema,
  sortColumnResponseSchema,
} from "./response";
import {
  columnParam,
  createColumnBody,
  projectIdParam,
  reorderColumnsBody,
  sortColumnBody,
  updateColumnBody,
} from "./schema";

const getColumnsRoute = createRoute({
  method: "get",
  operationId: "getColumns",
  path: "/{projectId}",
  tags: ["Columns"],
  summary: "Get columns",
  description: "Get a project's board columns, ordered by position.",
  middleware: [
    workspaceAccess.fromProject("projectId"),
    requireWorkspacePermission({ project: ["read"] }),
  ] as const,
  request: { params: projectIdParam },
  responses: {
    200: jsonResponse("List of columns ordered by position", columnListSchema),
    403: errorResponse("No access to the project, or missing read permission"),
    404: errorResponse("Project not found"),
  },
});

const createColumnRoute = createRoute({
  method: "post",
  operationId: "createColumn",
  path: "/{projectId}",
  tags: ["Columns"],
  summary: "Create column",
  description:
    "Add a column to the end of a project's board. The slug is derived from the name, with a numeric suffix such as `-2` when another column in the project already uses it.",
  middleware: [
    workspaceAccess.fromProject("projectId"),
    requireWorkspacePermission({ project: ["update"] }),
  ] as const,
  request: {
    params: projectIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: createColumnBody } },
    },
  },
  responses: {
    200: jsonResponse("The created column", columnSchema),
    400: errorResponse("Invalid body"),
    403: errorResponse(
      "No access to the project, or missing project:update permission",
    ),
    409: errorResponse("The slug is reserved for a virtual task status"),
    404: errorResponse("Project not found"),
  },
});

const reorderColumnsRoute = createRoute({
  method: "put",
  operationId: "reorderColumns",
  path: "/reorder/{projectId}",
  tags: ["Columns"],
  summary: "Reorder columns",
  description:
    "Set new positions for a project's columns and return the whole board in its new order.",
  middleware: [
    workspaceAccess.fromProject("projectId"),
    requireWorkspacePermission({ project: ["update"] }),
  ] as const,
  request: {
    params: projectIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: reorderColumnsBody } },
    },
  },
  responses: {
    200: jsonResponse("The reordered columns", columnListSchema),
    400: errorResponse("A column does not belong to this project"),
    403: errorResponse(
      "No access to the project, or missing project:update permission",
    ),
    404: errorResponse("Project not found"),
  },
});

const watchResponses = {
  200: jsonResponse(
    "Whether the caller now watches the list",
    columnWatchSchema,
  ),
  403: errorResponse("No access to the project"),
  404: errorResponse("Column not found"),
};

const watchColumnRoute = createRoute({
  method: "put",
  operationId: "watchColumn",
  path: "/{id}/watch",
  tags: ["Columns"],
  summary: "Watch a list",
  description:
    "Watch a list as the calling user: you get the notifications for its cards that the assignee gets. Watching again changes nothing.",
  middleware: [
    workspaceAccess.fromColumn("id"),
    requireWorkspacePermission({ project: ["read"] }),
  ] as const,
  request: { params: columnParam },
  responses: watchResponses,
});

const unwatchColumnRoute = createRoute({
  method: "delete",
  operationId: "unwatchColumn",
  path: "/{id}/watch",
  tags: ["Columns"],
  summary: "Stop watching a list",
  description:
    "Stop watching a list as the calling user. Unwatching a list you don't watch changes nothing.",
  middleware: [
    workspaceAccess.fromColumn("id"),
    requireWorkspacePermission({ project: ["read"] }),
  ] as const,
  request: { params: columnParam },
  responses: watchResponses,
});

const updateColumnRoute = createRoute({
  method: "put",
  operationId: "updateColumn",
  path: "/{id}",
  tags: ["Columns"],
  summary: "Update column",
  description:
    "Update a column. Omitted fields are left unchanged; icon and color accept null to clear them.",
  middleware: [
    workspaceAccess.fromColumn("id"),
    requireWorkspacePermission({ project: ["update"] }),
  ] as const,
  request: {
    params: columnParam,
    body: {
      required: true,
      content: { "application/json": { schema: updateColumnBody } },
    },
  },
  responses: {
    200: jsonResponse("The updated column", columnSchema),
    400: errorResponse("Invalid body"),
    403: errorResponse(
      "No access to the project, or missing project:update permission",
    ),
    404: errorResponse("Column not found"),
  },
});

const deleteColumnRoute = createRoute({
  method: "delete",
  operationId: "deleteColumn",
  path: "/{id}",
  tags: ["Columns"],
  summary: "Delete column",
  description:
    "Delete an empty column. A column holding tasks is refused until they are moved or deleted.",
  middleware: [
    workspaceAccess.fromColumn("id"),
    requireWorkspacePermission({ project: ["update"] }),
  ] as const,
  request: { params: columnParam },
  responses: {
    200: jsonResponse("The deleted column", columnSchema),
    403: errorResponse(
      "No access to the project, or missing project:update permission",
    ),
    409: errorResponse("The column still contains tasks"),
    404: errorResponse("Column not found"),
  },
});

const sortColumnRoute = createRoute({
  method: "post",
  operationId: "sortColumn",
  path: "/{id}/sort",
  tags: ["Columns"],
  summary: "Sort column",
  description:
    "Reorder the tasks in a column once, for everyone, by due date, priority, creation time, title or a number custom field. Later changes are not re-sorted. Tasks with no value for the sort key go last.",
  middleware: [
    workspaceAccess.fromColumn("id"),
    requireWorkspacePermission({ task: ["update"] }),
  ] as const,
  request: {
    params: columnParam,
    body: {
      required: true,
      content: { "application/json": { schema: sortColumnBody } },
    },
  },
  responses: {
    200: jsonResponse("The tasks that moved", sortColumnResponseSchema),
    400: errorResponse(
      "Invalid body, or the custom field is not a number field of this project",
    ),
    403: errorResponse(
      "No access to the project, or missing task:update permission",
    ),
    404: errorResponse("Column not found"),
  },
});

const column = apiRouter()
  .openapi(getColumnsRoute, async (c) =>
    c.json(await getColumns(c.req.valid("param").projectId), 200),
  )
  .openapi(createColumnRoute, async (c) => {
    const { projectId } = c.req.valid("param");
    const { name, icon, color, isFinal } = c.req.valid("json");
    return c.json(
      await createColumn({ projectId, name, icon, color, isFinal }),
      200,
    );
  })
  .openapi(reorderColumnsRoute, async (c) => {
    const { projectId } = c.req.valid("param");
    const { columns } = c.req.valid("json");
    return c.json(await reorderColumns(projectId, columns), 200);
  })
  .openapi(watchColumnRoute, async (c) =>
    c.json(
      await setColumnWatch(c.req.valid("param").id, c.get("userId"), true),
      200,
    ),
  )
  .openapi(unwatchColumnRoute, async (c) =>
    c.json(
      await setColumnWatch(c.req.valid("param").id, c.get("userId"), false),
      200,
    ),
  )
  .openapi(updateColumnRoute, async (c) =>
    c.json(
      await updateColumn(c.req.valid("param").id, c.req.valid("json")),
      200,
    ),
  )
  .openapi(sortColumnRoute, async (c) =>
    c.json(
      await sortColumn(
        c.req.valid("param").id,
        c.req.valid("json"),
        c.get("userId"),
      ),
      200,
    ),
  )
  .openapi(deleteColumnRoute, async (c) =>
    c.json(await deleteColumn(c.req.valid("param").id), 200),
  );

export default column;
