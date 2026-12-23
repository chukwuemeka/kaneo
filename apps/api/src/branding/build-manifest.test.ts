import { describe, expect, it } from "vite-plus/test";
import { buildManifest } from "./build-manifest";

describe("buildManifest", () => {
  it("keeps the default name and icons without branding", () => {
    const manifest = buildManifest({
      instanceName: "Kaneo",
      icon: null,
      webBase: "https://tasks.example.com/",
    });
    expect(manifest.name).toBe("Kaneo");
    expect(manifest.short_name).toBe("Kaneo");
    expect(manifest.icons).toEqual([
      {
        src: "https://tasks.example.com/web-app-manifest-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "https://tasks.example.com/web-app-manifest-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ]);
  });

  it("uses the instance name and the uploaded icon", () => {
    const manifest = buildManifest({
      instanceName: "Acme Project Tracker",
      icon: {
        url: "https://api.example.com/api/branding/icon?v=7",
        mimeType: "image/webp",
      },
      webBase: null,
    });
    expect(manifest.name).toBe("Acme Project Tracker");
    expect(manifest.short_name).toBe("Acme Project");
    expect(manifest.icons).toEqual([
      {
        src: "https://api.example.com/api/branding/icon?v=7",
        sizes: "any",
        type: "image/webp",
        purpose: "any",
      },
    ]);
  });
});
