type ManifestIcon = { url: string; mimeType: string };

type ManifestInput = {
  instanceName: string;
  /** The uploaded icon, or null for the default icons. */
  icon: ManifestIcon | null;
  /** Web origin that hosts the default icons; null leaves them relative. */
  webBase: string | null;
};

const DEFAULT_ICONS = [
  { file: "web-app-manifest-192x192.png", sizes: "192x192" },
  { file: "web-app-manifest-512x512.png", sizes: "512x512" },
];

/** `short_name` should stay short enough for a home-screen label. */
const SHORT_NAME_LENGTH = 12;

/** The web app manifest, with absolute URLs so any origin can serve it. */
export function buildManifest({ instanceName, icon, webBase }: ManifestInput) {
  const base = webBase?.replace(/\/+$/, "") ?? "";
  const icons = icon
    ? [{ src: icon.url, sizes: "any", type: icon.mimeType, purpose: "any" }]
    : DEFAULT_ICONS.map(({ file, sizes }) => ({
        src: `${base}/${file}`,
        sizes,
        type: "image/png",
        purpose: "maskable",
      }));

  return {
    name: instanceName,
    short_name: instanceName.slice(0, SHORT_NAME_LENGTH),
    icons,
    theme_color: "#141414",
    background_color: "#141414",
    display: "standalone",
  };
}
