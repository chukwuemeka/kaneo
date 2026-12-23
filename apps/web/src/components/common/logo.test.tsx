import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { Logo } from "./logo";

const m = vi.hoisted(() => ({
  branding: {} as Record<string, unknown>,
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, ...props }: Record<string, unknown>) => (
    <a {...props}>{children as never}</a>
  ),
}));
vi.mock("@/hooks/use-branding", () => ({ default: () => m.branding }));

const srcs = () =>
  screen
    .getAllByRole("img", { hidden: true })
    .map((i) => i.getAttribute("src"));

describe("Logo", () => {
  afterEach(cleanup);

  it("shows the Kaneo mark when nothing is uploaded", () => {
    m.branding = { instanceName: "Kaneo", logoLight: null, logoDark: null };
    render(<Logo />);
    expect(srcs()).toEqual(["/logo-dark.svg", "/logo-light.svg"]);
  });

  it("shows each uploaded logo in its theme, alt text is the instance name", () => {
    m.branding = { instanceName: "Acme", logoLight: "/l", logoDark: "/d" };
    render(<Logo />);
    expect(srcs()).toEqual(["/l", "/d"]);
    expect(screen.getAllByAltText("Acme", { exact: true })).toHaveLength(2);
  });
});
