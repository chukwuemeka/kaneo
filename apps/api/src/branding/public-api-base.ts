/**
 * The origin where this API's `/api/...` paths are reachable from outside:
 * `KANEO_API_URL` when set, otherwise the web origin, which proxies `/api` in
 * the bundled image. Null when neither is configured.
 */
export function publicApiBase(
  env: Record<string, string | undefined> = process.env,
) {
  const raw = env.KANEO_API_URL?.trim() || env.KANEO_CLIENT_URL?.trim();
  if (!raw) return null;
  return raw.replace(/\/+$/, "").replace(/\/api$/, "");
}

/** Make a `/api/...` path absolute, or null when no public base is configured. */
export function absoluteApiUrl(
  path: string,
  env: Record<string, string | undefined> = process.env,
) {
  const base = publicApiBase(env);
  return base ? `${base}${path}` : null;
}
