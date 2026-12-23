import { HTTPException } from "hono/http-exception";
import {
  brandingKindParam,
  brandingRemovedSchema,
  brandingSchema,
  uploadBrandingBody,
} from "../branding/schema";
import {
  decodeBrandingUpload,
  MAX_BRANDING_BYTES,
  MAX_BRANDING_REQUEST_BYTES,
} from "../branding/decode-branding-upload";
import {
  apiRouter,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import { boundedRequestBody } from "../utils/bounded-request-body";
import { requireUserSession } from "../utils/require-user-session";
import { adminAuditRequest } from "./audit/admin-audit-request";
import removeBranding from "./controllers/remove-branding";
import saveBranding from "./controllers/save-branding";
import { requireInstancePermission } from "./roles/require-instance-permission";

const forbidden = errorResponse(
  "The caller lacks the instance permission or used an API key",
);

const uploadRoute = createRoute({
  method: "put",
  operationId: "uploadInstanceBranding",
  path: "/{kind}",
  tags: ["Admin"],
  summary: "Upload branding image",
  description: `Store a base64 encoded light logo, dark logo or square icon (PNG, JPEG, or WebP, up to ${MAX_BRANDING_BYTES / 1024}KB; SVG is not accepted). The bytes must match the declared type. Replaces any existing image of that kind. Requires the \`instance:settings\` instance permission; API keys are rejected.`,
  middleware: [
    requireUserSession,
    requireInstancePermission("instance:settings"),
    boundedRequestBody(MAX_BRANDING_REQUEST_BYTES),
  ] as const,
  request: {
    params: brandingKindParam,
    body: {
      required: true,
      content: { "application/json": { schema: uploadBrandingBody } },
    },
  },
  responses: {
    200: jsonResponse("Image stored", brandingSchema),
    400: errorResponse(
      "Unsupported type, bytes that do not match the type, malformed base64, or too large",
    ),
    403: forbidden,
    408: errorResponse("Request body timed out"),
    413: errorResponse("Request body exceeds the upload limit"),
  },
});

const removeRoute = createRoute({
  method: "delete",
  operationId: "deleteInstanceBranding",
  path: "/{kind}",
  tags: ["Admin"],
  summary: "Remove branding image",
  description:
    "Remove the stored image of that kind. Succeeds even when there was nothing to remove. Requires the `instance:settings` instance permission; API keys are rejected.",
  middleware: [
    requireUserSession,
    requireInstancePermission("instance:settings"),
  ] as const,
  request: { params: brandingKindParam },
  responses: {
    200: jsonResponse("Image removed", brandingRemovedSchema),
    403: forbidden,
  },
});

const adminBrandingRoutes = apiRouter()
  .openapi(uploadRoute, async (c) => {
    const { kind } = c.req.valid("param");
    let upload: ReturnType<typeof decodeBrandingUpload>;
    try {
      upload = decodeBrandingUpload(c.req.valid("json"));
    } catch (error) {
      throw new HTTPException(400, {
        message: error instanceof Error ? error.message : "Invalid image",
      });
    }
    return c.json(await saveBranding(kind, upload, adminAuditRequest(c)), 200);
  })
  .openapi(removeRoute, async (c) =>
    c.json(
      await removeBranding(c.req.valid("param").kind, adminAuditRequest(c)),
      200,
    ),
  );

export default adminBrandingRoutes;
