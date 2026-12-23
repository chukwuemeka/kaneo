import { getApiUrl } from "@/fetchers/get-api-url";

/** Point a relative `/api/...` path at the API origin; other values pass through. */
export function resolveApiAssetSrc(src: string | undefined | null) {
  if (!src?.startsWith("/api/")) return src ?? undefined;
  return getApiUrl(src.slice("/api/".length));
}
