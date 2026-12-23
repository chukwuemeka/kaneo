import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import useBranding from "./use-branding";

const m = vi.hoisted(() => ({ data: undefined as unknown }));
vi.mock("@/hooks/queries/config/use-get-config", () => ({
  default: () => ({ data: m.data }),
}));

afterEach(() => vi.unstubAllEnvs());

describe("useBranding", () => {
  it("defaults before the config loads", () => {
    m.data = undefined;
    const { result } = renderHook(() => useBranding());
    expect(result.current).toEqual({
      instanceName: "Kaneo",
      logoLight: null,
      logoDark: null,
      icon: null,
      hidePoweredBy: false,
    });
  });

  it("resolves URLs against the API origin and fills a missing theme", () => {
    vi.stubEnv("VITE_API_URL", "https://api.example.com");
    m.data = {
      instanceName: "Acme",
      hidePoweredBy: true,
      branding: {
        logoLight: "/api/branding/logo_light?v=1",
        logoDark: null,
        icon: "/api/branding/icon?v=2",
      },
    };
    const { result } = renderHook(() => useBranding());
    expect(result.current).toEqual({
      instanceName: "Acme",
      logoLight: "https://api.example.com/api/branding/logo_light?v=1",
      logoDark: "https://api.example.com/api/branding/logo_light?v=1",
      icon: "https://api.example.com/api/branding/icon?v=2",
      hidePoweredBy: true,
    });
  });
});
