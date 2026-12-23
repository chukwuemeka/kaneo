const DEFAULT_ATTR = "data-default-href";

/** Point the icon links at `href`, or restore the page's own icons when null. */
export function applyFavicon(doc: Document, href: string | null) {
  const links = doc.querySelectorAll<HTMLLinkElement>(
    'link[rel="icon"], link[rel="shortcut icon"]',
  );
  for (const link of links) {
    if (!link.hasAttribute(DEFAULT_ATTR)) {
      link.setAttribute(DEFAULT_ATTR, link.getAttribute("href") ?? "");
      link.setAttribute("data-default-type", link.getAttribute("type") ?? "");
    }
    if (href) {
      link.setAttribute("href", href);
      // The default is an SVG; an uploaded PNG/JPEG/WebP is not.
      link.removeAttribute("type");
    } else {
      link.setAttribute("href", link.getAttribute(DEFAULT_ATTR) ?? "");
      const type = link.getAttribute("data-default-type");
      if (type) link.setAttribute("type", type);
    }
  }
}
