import { z } from "../openapi";
import { INSTANCE_BRANDING_KINDS } from "./kinds";
import { MAX_BRANDING_INPUT_CHARS } from "./decode-branding-upload";

export const brandingKindParam = z.object({
  kind: z.enum(INSTANCE_BRANDING_KINDS).openapi({
    description:
      "`logo_light` for light backgrounds, `logo_dark` for dark backgrounds, `icon` for the square icon.",
  }),
});

export const uploadBrandingBody = z.object({
  contentType: z.string().max(64).openapi({
    description: "One of image/png, image/jpeg, or image/webp.",
    example: "image/png",
  }),
  data: z
    .string()
    .max(MAX_BRANDING_INPUT_CHARS)
    .openapi({ description: "Base64 encoded image bytes." }),
});

export const brandingSchema = z
  .object({
    kind: z.enum(INSTANCE_BRANDING_KINDS),
    url: z.string().openapi({
      description: "Versioned public URL, served from /api/branding/{kind}.",
    }),
    size: z.number().int(),
  })
  .openapi("InstanceBranding");

export const brandingRemovedSchema = z
  .object({ removed: z.boolean() })
  .openapi("InstanceBrandingRemoved");
