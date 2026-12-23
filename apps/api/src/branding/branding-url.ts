import type { InstanceBrandingKind } from "./kinds";

/** Versioned by `updated_at`, so a replaced image never hits a stale cache. */
export function buildBrandingUrl(kind: InstanceBrandingKind, updatedAt: Date) {
  return `/api/branding/${kind}?v=${updatedAt.getTime()}`;
}
