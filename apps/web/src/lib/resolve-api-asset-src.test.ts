import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { resolveApiAssetSrc } from "./resolve-api-asset-src";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("resolveApiAssetSrc", () => {
  it("points a branding URL, version included, at the API origin", () => {
    vi.stubEnv("VITE_API_URL", "https://api.example.com");

    expect(resolveApiAssetSrc("/api/branding/logo_light?v=123")).toBe(
      "https://api.example.com/api/branding/logo_light?v=123",
    );
  });

  it("leaves other URLs and empty values alone", () => {
    expect(resolveApiAssetSrc("https://cdn.example.com/a.png")).toBe(
      "https://cdn.example.com/a.png",
    );
    expect(resolveApiAssetSrc(null)).toBeUndefined();
    expect(resolveApiAssetSrc("")).toBe("");
  });
});
