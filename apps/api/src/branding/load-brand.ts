import { getInstanceSettings } from "../instance-settings/get-instance-settings";
import { buildBrandingUrl } from "./branding-url";
import { absoluteApiUrl } from "./public-api-base";
import { readBrandingUpdates } from "./read-branding-urls";

/** The name and absolute logo URLs for server-sent messages, read once. */
export async function loadBrand() {
  const [settings, updates] = await Promise.all([
    getInstanceSettings(),
    readBrandingUpdates(),
  ]);
  const logo = (kind: "logo_light" | "logo_dark") => {
    const updatedAt = updates[kind];
    return updatedAt ? absoluteApiUrl(buildBrandingUrl(kind, updatedAt)) : null;
  };
  return {
    name: settings.instanceName,
    logoLight: logo("logo_light"),
    logoDark: logo("logo_dark"),
  };
}
