import { describe, expect, it } from "vite-plus/test";
import { selectBrandLogos } from "./select-brand-logos";

describe("selectBrandLogos", () => {
  it("uses each logo in its own theme", () => {
    expect(selectBrandLogos({ logoLight: "/l", logoDark: "/d" })).toEqual({
      light: "/l",
      dark: "/d",
    });
  });

  it("uses a lone logo in both themes", () => {
    expect(selectBrandLogos({ logoLight: "/l", logoDark: null })).toEqual({
      light: "/l",
      dark: "/l",
    });
    expect(selectBrandLogos({ logoLight: null, logoDark: "/d" })).toEqual({
      light: "/d",
      dark: "/d",
    });
  });

  it("falls back to the Kaneo mark when none is set", () => {
    expect(selectBrandLogos({ logoLight: null, logoDark: null })).toEqual({
      light: null,
      dark: null,
    });
  });
});
