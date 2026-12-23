import type { OpenAPIHono } from "@hono/zod-openapi";
import type { ApiEnvironment } from "../api-environment";
import { getInstanceSettings } from "../instance-settings/get-instance-settings";
import { createRoute, z } from "../openapi";
import { buildBrandingUrl } from "./branding-url";
import { buildManifest } from "./build-manifest";
import { absoluteApiUrl } from "./public-api-base";
import { readBrandingIcon } from "./read-branding-icon";

const manifestSchema = z
  .object({
    name: z.string(),
    short_name: z.string(),
    icons: z.array(
      z.object({
        src: z.string(),
        sizes: z.string(),
        type: z.string(),
        purpose: z.string(),
      }),
    ),
    theme_color: z.string(),
    background_color: z.string(),
    display: z.string(),
  })
  .openapi("WebManifest");

/** The web app manifest with the instance name and icon; public like `/config`. */
export function registerManifestRoute(api: OpenAPIHono<ApiEnvironment>) {
  api.openapi(
    createRoute({
      method: "get",
      operationId: "getWebManifest",
      path: "/manifest.webmanifest",
      tags: ["Config"],
      summary: "Get web app manifest",
      description:
        "The web app manifest built from the instance name and uploaded icon, so installed copies of the app carry them. Public. The web app switches to it only when branding is set; otherwise its static manifest stays.",
      security: [],
      responses: {
        200: {
          description: "The manifest",
          content: {
            "application/manifest+json": { schema: manifestSchema },
          },
        },
      },
    }),
    async (c) => {
      const [settings, icon] = await Promise.all([
        getInstanceSettings(),
        readBrandingIcon(),
      ]);
      const iconUrl = icon
        ? absoluteApiUrl(buildBrandingUrl("icon", icon.updatedAt))
        : null;
      const manifest = buildManifest({
        instanceName: settings.instanceName,
        icon:
          icon && iconUrl ? { url: iconUrl, mimeType: icon.mimeType } : null,
        webBase: process.env.KANEO_CLIENT_URL?.trim() || null,
      });
      return c.json(manifest, 200, {
        "Content-Type": "application/manifest+json",
        "Cache-Control": "public, max-age=60",
      });
    },
  );
}
