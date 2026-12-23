import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import type { AdminSettings } from "@/fetchers/admin/settings-types";
import { BrandingSection } from "./branding-section";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/hooks/queries/config/use-get-config", () => ({
  default: () => ({
    data: {
      branding: {
        logoLight: "/api/branding/logo_light?v=1",
        logoDark: null,
        icon: null,
      },
    },
  }),
}));
vi.mock("./branding-slot", () => ({
  BrandingSlot: ({ kind, url }: { kind: string; url: string | null }) => (
    <div data-testid={`slot-${kind}`}>{url ?? "none"}</div>
  ),
}));

const settings = { hidePoweredBy: false } as AdminSettings;

describe("BrandingSection", () => {
  afterEach(cleanup);

  it("passes each slot its URL from the config", () => {
    render(
      <BrandingSection
        settings={settings}
        pending={false}
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByTestId("slot-logo_light").textContent).toBe(
      "/api/branding/logo_light?v=1",
    );
    expect(screen.getByTestId("slot-icon").textContent).toBe("none");
  });

  it("toggles hidePoweredBy through the settings update", () => {
    const onChange = vi.fn();
    render(
      <BrandingSection
        settings={settings}
        pending={false}
        onChange={onChange}
      />,
    );
    fireEvent.click(
      screen.getByRole("switch", {
        name: "settings:adminSettings.branding.hidePoweredBy",
      }),
    );
    expect(onChange).toHaveBeenCalledWith({ hidePoweredBy: true });
  });
});
