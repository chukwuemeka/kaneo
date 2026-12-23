import { beforeEach, describe, expect, it } from "vite-plus/test";
import { applyManifest } from "./apply-manifest";

const href = () =>
  document.querySelector('link[rel="manifest"]')?.getAttribute("href");

describe("applyManifest", () => {
  beforeEach(() => {
    document.head.innerHTML =
      '<link rel="manifest" href="/site.webmanifest" />';
  });

  it("switches to the dynamic manifest and back", () => {
    applyManifest(document, "https://api.example.com/api/manifest.webmanifest");
    expect(href()).toBe("https://api.example.com/api/manifest.webmanifest");
    applyManifest(document, null);
    expect(href()).toBe("/site.webmanifest");
  });

  it("does nothing without a manifest link", () => {
    document.head.innerHTML = "";
    expect(() => applyManifest(document, "/x")).not.toThrow();
  });
});
