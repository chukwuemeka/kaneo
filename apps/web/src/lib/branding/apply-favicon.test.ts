import { beforeEach, describe, expect, it } from "vite-plus/test";
import { applyFavicon } from "./apply-favicon";

function icon() {
  return document.querySelector('link[rel="icon"]') as HTMLLinkElement;
}

describe("applyFavicon", () => {
  beforeEach(() => {
    document.head.innerHTML =
      '<link rel="icon" type="image/svg+xml" href="/favicon.svg" />' +
      '<link rel="shortcut icon" href="/favicon.svg" />';
  });

  it("points the icons at the uploaded image", () => {
    applyFavicon(document, "https://api.example.com/api/branding/icon?v=1");
    expect(icon().getAttribute("href")).toBe(
      "https://api.example.com/api/branding/icon?v=1",
    );
    expect(icon().hasAttribute("type")).toBe(false);
  });

  it("restores the default when the icon is removed", () => {
    applyFavicon(document, "/api/branding/icon?v=1");
    applyFavicon(document, null);
    expect(icon().getAttribute("href")).toBe("/favicon.svg");
    expect(icon().getAttribute("type")).toBe("image/svg+xml");
  });

  it("keeps the default when none was ever set", () => {
    applyFavicon(document, null);
    expect(icon().getAttribute("href")).toBe("/favicon.svg");
  });
});
