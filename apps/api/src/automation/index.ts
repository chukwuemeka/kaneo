import {
  apiRouter,
  type BaseVariables,
  createRoute,
  errorResponse,
  jsonResponse,
  z,
} from "../openapi";
import { requireWorkspacePermission } from "../utils/require-workspace-permission";
import { workspaceAccess } from "../utils/workspace-access-middleware";
import createAutomation from "./controllers/create-automation";
import deleteAutomation from "./controllers/delete-automation";
import getAutomation from "./controllers/get-automation";
import listAutomationRuns from "./controllers/list-automation-runs";
import listAutomations from "./controllers/list-automations";
import reorderAutomations from "./controllers/reorder-automations";
import updateAutomation from "./controllers/update-automation";
import { rotateAutomationWebhookSecret } from "./delivery/webhook-secret";
import {
  automationListItemSchema,
  automationListSchema,
  automationRunListSchema,
  automationRunSummarySchema,
  boardMatchCountSchema,
  automationSchema,
  buttonStateListSchema,
} from "./response";
import { listButtonStates } from "./run-button/button-states";
import { countBoardMatches } from "./run-button/count-board-matches";
import { runButton } from "./run-button/run-button";
import {
  automationParam,
  createAutomationBody,
  listAutomationsQuery,
  listRunsQuery,
  projectIdParam,
  reorderAutomationsBody,
  runAutomationBody,
  setAutomationEnabledBody,
  updateAutomationBody,
} from "./schema";
import { registerAutomationSubscriber } from "./subscribe";

registerAutomationSubscriber();

const TAGS = ["Automations"];
const forbiddenRead = errorResponse(
  "No access to the project, or missing read permission",
);
const forbiddenUpdate = errorResponse(
  "No access to the project, or missing project:update permission",
);

const listAutomationsRoute = createRoute({
  method: "get",
  operationId: "listAutomations",
  path: "/project/{projectId}",
  tags: TAGS,
  summary: "List automations",
  description:
    "List a project's automations (event rules, card and board buttons, due-date commands) in display order.",
  middleware: [
    workspaceAccess.fromProject("projectId"),
    requireWorkspacePermission({ project: ["read"] }),
  ] as const,
  request: { params: projectIdParam, query: listAutomationsQuery },
  responses: {
    200: jsonResponse(
      "Automations in position order, each with its newest run status",
      z.array(automationListItemSchema),
    ),
    403: forbiddenRead,
    404: errorResponse("Project not found"),
  },
});

const createAutomationRoute = createRoute({
  method: "post",
  operationId: "createAutomation",
  path: "/project/{projectId}",
  tags: TAGS,
  summary: "Create automation",
  description:
    "Create an automation at the end of the project's list. The kind follows the trigger. Every referenced column, label, custom field, member, project and integration must belong to this project or its workspace.",
  middleware: [
    workspaceAccess.fromProject("projectId"),
    requireWorkspacePermission({ project: ["update"] }),
  ] as const,
  request: {
    params: projectIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: createAutomationBody } },
    },
  },
  responses: {
    200: jsonResponse("The created automation", automationSchema),
    400: errorResponse(
      "Invalid definition, or a reference outside this project",
    ),
    403: forbiddenUpdate,
    404: errorResponse("Project not found"),
  },
});

const reorderAutomationsRoute = createRoute({
  method: "put",
  operationId: "reorderAutomations",
  path: "/project/{projectId}/reorder",
  tags: TAGS,
  summary: "Reorder automations",
  description:
    "Set the position of several automations. Rules sharing a trigger run top to bottom.",
  middleware: [
    workspaceAccess.fromProject("projectId"),
    requireWorkspacePermission({ project: ["update"] }),
  ] as const,
  request: {
    params: projectIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: reorderAutomationsBody } },
    },
  },
  responses: {
    200: jsonResponse("Automations in their new order", automationListSchema),
    400: errorResponse("An automation belongs to another project"),
    403: forbiddenUpdate,
    404: errorResponse("Project not found"),
  },
});

const listRunsRoute = createRoute({
  method: "get",
  operationId: "listAutomationRuns",
  path: "/project/{projectId}/runs",
  tags: TAGS,
  summary: "List automation runs",
  description:
    "List the project's automation run log, newest first. Page with `before`.",
  middleware: [
    workspaceAccess.fromProject("projectId"),
    requireWorkspacePermission({ project: ["read"] }),
  ] as const,
  request: { params: projectIdParam, query: listRunsQuery },
  responses: {
    200: jsonResponse("Runs, newest first", automationRunListSchema),
    400: errorResponse("`before` is not a run id in this project"),
    403: forbiddenRead,
    404: errorResponse("Project not found"),
  },
});

const getAutomationRoute = createRoute({
  method: "get",
  operationId: "getAutomation",
  path: "/{id}",
  tags: TAGS,
  summary: "Get automation",
  middleware: [
    workspaceAccess.fromAutomation("id"),
    requireWorkspacePermission({ project: ["read"] }),
  ] as const,
  request: { params: automationParam },
  responses: {
    200: jsonResponse("The automation", automationSchema),
    403: forbiddenRead,
    404: errorResponse("Automation not found"),
  },
});

const updateAutomationRoute = createRoute({
  method: "put",
  operationId: "updateAutomation",
  path: "/{id}",
  tags: TAGS,
  summary: "Update automation",
  description:
    "Update an automation. Omitted fields are left unchanged; the merged definition is validated as a whole.",
  middleware: [
    workspaceAccess.fromAutomation("id"),
    requireWorkspacePermission({ project: ["update"] }),
  ] as const,
  request: {
    params: automationParam,
    body: {
      required: true,
      content: { "application/json": { schema: updateAutomationBody } },
    },
  },
  responses: {
    200: jsonResponse("The updated automation", automationSchema),
    400: errorResponse(
      "Invalid definition, or a reference outside this project",
    ),
    403: forbiddenUpdate,
    404: errorResponse("Automation not found"),
  },
});

const setAutomationEnabledRoute = createRoute({
  method: "put",
  operationId: "setAutomationEnabled",
  path: "/{id}/enabled",
  tags: TAGS,
  summary: "Enable or disable automation",
  middleware: [
    workspaceAccess.fromAutomation("id"),
    requireWorkspacePermission({ project: ["update"] }),
  ] as const,
  request: {
    params: automationParam,
    body: {
      required: true,
      content: { "application/json": { schema: setAutomationEnabledBody } },
    },
  },
  responses: {
    200: jsonResponse("The updated automation", automationSchema),
    403: forbiddenUpdate,
    404: errorResponse("Automation not found"),
  },
});

const rotateWebhookSecretRoute = createRoute({
  method: "post",
  operationId: "rotateAutomationWebhookSecret",
  path: "/{id}/webhook-secret",
  tags: TAGS,
  summary: "Rotate automation webhook secret",
  description:
    'Create or replace the secret that signs this automation\'s call_webhook deliveries (`x-kaneo-signature: sha256=HMAC(secret, timestamp + "." + body)`). The secret is returned only in this response. Requires NOTIFICATION_SECRET_ENCRYPTION_KEY.',
  middleware: [
    workspaceAccess.fromAutomation("id"),
    requireWorkspacePermission({ project: ["update"] }),
  ] as const,
  request: { params: automationParam },
  responses: {
    200: jsonResponse(
      "The new signing secret, shown once",
      z.object({ secret: z.string() }),
    ),
    403: forbiddenUpdate,
    404: errorResponse("Automation not found"),
    409: errorResponse("Secret encryption is not configured"),
  },
});

const deleteAutomationRoute = createRoute({
  method: "delete",
  operationId: "deleteAutomation",
  path: "/{id}",
  tags: TAGS,
  summary: "Delete automation",
  description:
    "Delete an automation and its run log. Returns the automation that was removed.",
  middleware: [
    workspaceAccess.fromAutomation("id"),
    requireWorkspacePermission({ project: ["update"] }),
  ] as const,
  request: { params: automationParam },
  responses: {
    200: jsonResponse("The deleted automation", automationSchema),
    403: forbiddenUpdate,
    404: errorResponse("Automation not found"),
  },
});

const buttonStatesRoute = createRoute({
  method: "get",
  operationId: "listAutomationButtonStates",
  path: "/project/{projectId}/button-states",
  tags: TAGS,
  summary: "List button states",
  description:
    "Whether the caller can run each card and board button in the project. A button is disabled when it is turned off, has a step that is not supported yet, or has a step the caller lacks permission for.",
  middleware: [
    workspaceAccess.fromProject("projectId"),
    requireWorkspacePermission({ project: ["read"] }),
  ] as const,
  request: { params: projectIdParam },
  responses: {
    200: jsonResponse("One state per button", buttonStateListSchema),
    403: forbiddenRead,
    404: errorResponse("Project not found"),
  },
});

const runAutomationRoute = createRoute({
  method: "post",
  operationId: "runAutomation",
  path: "/{id}/run",
  tags: TAGS,
  summary: "Run button",
  description:
    "Run a card button on `taskId`, or a board button on `taskIds` or the board's active filter. The run acts as the caller, and every step must be one the caller may perform. Board runs are synchronous, capped at 500 tasks, and limited per project.",
  middleware: [
    workspaceAccess.fromAutomation("id"),
    requireWorkspacePermission({ project: ["read"] }),
  ] as const,
  request: {
    params: automationParam,
    body: {
      required: true,
      content: { "application/json": { schema: runAutomationBody } },
    },
  },
  responses: {
    200: jsonResponse("The run summary", automationRunSummarySchema),
    400: errorResponse(
      "Not a button, turned off, more than 500 tasks (code `BOARD_RUN_TOO_MANY_TASKS`), or a task, column or label outside the project",
    ),
    403: errorResponse(
      "No access to the project, or missing permission for a step",
    ),
    404: errorResponse("Automation not found"),
    429: errorResponse("Too many board runs in this project"),
  },
});

const countMatchesRoute = createRoute({
  method: "post",
  operationId: "countAutomationMatches",
  path: "/{id}/match-count",
  tags: TAGS,
  summary: "Count board button matches",
  description:
    "How many tasks a board button would change on `taskIds` or the board's active filter, without running it. Writes nothing and does not count against the board-run limit. Over 500 tasks is rejected with code `BOARD_RUN_TOO_MANY_TASKS`.",
  middleware: [
    workspaceAccess.fromAutomation("id"),
    requireWorkspacePermission({ project: ["read"] }),
  ] as const,
  request: {
    params: automationParam,
    body: {
      required: true,
      content: { "application/json": { schema: runAutomationBody } },
    },
  },
  responses: {
    200: jsonResponse("The task counts", boardMatchCountSchema),
    400: errorResponse(
      "Not a board button, turned off, more than 500 tasks, or a task, column or label outside the project",
    ),
    403: errorResponse(
      "No access to the project, or missing permission for a step",
    ),
    404: errorResponse("Automation not found"),
  },
});

const apiKeyScope = (apiKey: unknown) =>
  (apiKey as { permissions?: Record<string, string[]> | null } | undefined)
    ?.permissions ?? null;

const automation = apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(listAutomationsRoute, async (c) =>
    c.json(
      await listAutomations(
        c.req.valid("param").projectId,
        c.req.valid("query").kind,
      ),
      200,
    ),
  )
  .openapi(createAutomationRoute, async (c) => {
    const { projectId } = c.req.valid("param");
    const { name, enabled, ...definition } = c.req.valid("json");
    return c.json(
      await createAutomation({
        projectId,
        workspaceId: c.get("workspaceId"),
        userId: c.get("userId"),
        name,
        enabled,
        definition,
      }),
      200,
    );
  })
  .openapi(reorderAutomationsRoute, async (c) =>
    c.json(
      await reorderAutomations(
        c.req.valid("param").projectId,
        c.req.valid("json").automations,
      ),
      200,
    ),
  )
  .openapi(listRunsRoute, async (c) =>
    c.json(
      await listAutomationRuns(
        c.req.valid("param").projectId,
        c.req.valid("query"),
      ),
      200,
    ),
  )
  .openapi(buttonStatesRoute, async (c) =>
    c.json(
      await listButtonStates({
        projectId: c.req.valid("param").projectId,
        workspaceId: c.get("workspaceId"),
        userId: c.get("userId"),
        apiKeyPermissions: apiKeyScope(c.get("apiKey")),
      }),
      200,
    ),
  )
  .openapi(runAutomationRoute, async (c) =>
    c.json(
      await runButton({
        automationId: c.req.valid("param").id,
        workspaceId: c.get("workspaceId"),
        userId: c.get("userId"),
        apiKeyPermissions: apiKeyScope(c.get("apiKey")),
        target: c.req.valid("json"),
      }),
      200,
    ),
  )
  .openapi(countMatchesRoute, async (c) =>
    c.json(
      await countBoardMatches({
        automationId: c.req.valid("param").id,
        workspaceId: c.get("workspaceId"),
        userId: c.get("userId"),
        apiKeyPermissions: apiKeyScope(c.get("apiKey")),
        target: c.req.valid("json"),
      }),
      200,
    ),
  )
  .openapi(getAutomationRoute, async (c) =>
    c.json(await getAutomation(c.req.valid("param").id), 200),
  )
  .openapi(updateAutomationRoute, async (c) =>
    c.json(
      await updateAutomation(
        c.req.valid("param").id,
        { workspaceId: c.get("workspaceId"), userId: c.get("userId") },
        c.req.valid("json"),
      ),
      200,
    ),
  )
  .openapi(setAutomationEnabledRoute, async (c) =>
    c.json(
      await updateAutomation(
        c.req.valid("param").id,
        { workspaceId: c.get("workspaceId"), userId: c.get("userId") },
        { enabled: c.req.valid("json").enabled },
      ),
      200,
    ),
  )
  .openapi(rotateWebhookSecretRoute, async (c) =>
    c.json(
      { secret: await rotateAutomationWebhookSecret(c.req.valid("param").id) },
      200,
    ),
  )
  .openapi(deleteAutomationRoute, async (c) =>
    c.json(await deleteAutomation(c.req.valid("param").id), 200),
  );

export default automation;
