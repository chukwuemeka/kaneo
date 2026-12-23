import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { BrandingSlot } from "./branding-slot";

const m = vi.hoisted(() => ({
  upload: vi.fn(),
  remove: vi.fn(),
  error: vi.fn(),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/hooks/mutations/admin/use-upload-admin-branding", () => ({
  default: () => ({ mutate: m.upload, isPending: false }),
}));
vi.mock("@/hooks/mutations/admin/use-delete-admin-branding", () => ({
  default: () => ({ mutate: m.remove, isPending: false }),
}));
vi.mock("@/lib/toast", () => ({
  toast: { success: vi.fn(), error: m.error },
}));

function pick(kind: string, file: File) {
  fireEvent.change(screen.getByTestId(`branding-input-${kind}`), {
    target: { files: [file] },
  });
}

describe("BrandingSlot", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
  });
  beforeEach(() => vi.clearAllMocks());

  it("shows the preview from the API origin when a URL is set", () => {
    vi.stubEnv("VITE_API_URL", "https://api.example.com");
    render(<BrandingSlot kind="logo_dark" url="/api/branding/logo_dark?v=1" />);
    const img = screen.getByRole("img") as HTMLImageElement;
    expect(img.getAttribute("src")).toBe(
      "https://api.example.com/api/branding/logo_dark?v=1",
    );
    expect(
      screen.getByTestId("branding-preview-logo_dark").className,
    ).toContain("bg-zinc-900");
  });

  it("offers no removal without an image", () => {
    render(<BrandingSlot kind="icon" url={null} />);
    expect(screen.queryByRole("img")).toBeNull();
    expect(
      screen.queryByRole("button", {
        name: "settings:adminSettings.branding.remove",
      }),
    ).toBeNull();
  });

  it("uploads the chosen file for its kind", () => {
    render(<BrandingSlot kind="icon" url={null} />);
    const file = new File([new Uint8Array(4)], "i.png", { type: "image/png" });
    pick("icon", file);
    expect(m.upload).toHaveBeenCalledWith({ kind: "icon", file });
  });

  it("rejects an oversized file before uploading", () => {
    render(<BrandingSlot kind="icon" url={null} />);
    pick(
      "icon",
      new File([new Uint8Array(1024 * 1024 + 1)], "big.png", {
        type: "image/png",
      }),
    );
    expect(m.upload).not.toHaveBeenCalled();
    expect(m.error).toHaveBeenCalledWith(
      "settings:adminSettings.branding.invalid.size",
    );
  });

  it("removes the image of its kind", () => {
    render(
      <BrandingSlot kind="logo_light" url="/api/branding/logo_light?v=1" />,
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "settings:adminSettings.branding.remove",
      }),
    );
    expect(m.remove).toHaveBeenCalledWith("logo_light");
  });
});
