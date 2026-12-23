const DEFAULT_ATTR = "data-default-href";

/** Point the manifest link at `href`, or restore the static manifest when null. */
export function applyManifest(doc: Document, href: string | null) {
  const link = doc.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  if (!link) return;
  if (!link.hasAttribute(DEFAULT_ATTR)) {
    link.setAttribute(DEFAULT_ATTR, link.getAttribute("href") ?? "");
  }
  link.setAttribute("href", href ?? link.getAttribute(DEFAULT_ATTR) ?? "");
}
