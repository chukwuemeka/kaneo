import useGetConfig from "@/hooks/queries/config/use-get-config";
import { selectBrandLogos } from "@/lib/branding/select-brand-logos";
import { resolveApiAssetSrc } from "@/lib/resolve-api-asset-src";

/** The instance's uploaded branding from the public config, URLs resolved. */
function useBranding() {
  const { data: config } = useGetConfig();
  const branding = config?.branding;
  const logos = selectBrandLogos({
    logoLight: branding?.logoLight ?? null,
    logoDark: branding?.logoDark ?? null,
  });

  return {
    instanceName: config?.instanceName ?? "Kaneo",
    logoLight: resolveApiAssetSrc(logos.light) ?? null,
    logoDark: resolveApiAssetSrc(logos.dark) ?? null,
    icon: resolveApiAssetSrc(branding?.icon) ?? null,
    hidePoweredBy: config?.hidePoweredBy ?? false,
  };
}

export default useBranding;
