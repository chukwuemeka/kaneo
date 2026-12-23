import { useEffect } from "react";
import useGetConfig from "@/hooks/queries/config/use-get-config";
import { applyManifest } from "@/lib/branding/apply-manifest";
import { resolveApiAssetSrc } from "@/lib/resolve-api-asset-src";

const DEFAULT_INSTANCE_NAME = "Kaneo";

/**
 * Installed copies carry the instance name and icon. The API builds that
 * manifest, so it works for the bundled and the separately hosted web app; the
 * static manifest stays when nothing is customised.
 */
export function ManifestSync() {
  const { data: config } = useGetConfig();
  const customised =
    Boolean(config?.branding.icon) ||
    (config !== undefined && config.instanceName !== DEFAULT_INSTANCE_NAME);
  const version = `${config?.instanceName ?? ""}|${config?.branding.icon ?? ""}`;

  useEffect(() => {
    applyManifest(
      document,
      customised
        ? (resolveApiAssetSrc(
            `/api/manifest.webmanifest?v=${encodeURIComponent(version)}`,
          ) ?? null)
        : null,
    );
  }, [customised, version]);

  return null;
}
