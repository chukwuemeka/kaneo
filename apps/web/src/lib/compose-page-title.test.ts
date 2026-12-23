import { describe, expect, it } from "vite-plus/test";
import { composePageTitle } from "./compose-page-title";

describe("composePageTitle", () => {
  it("leaves the title alone for the default name", () => {
    expect(composePageTitle("Settings", "Kaneo")).toBe("Settings");
  });

  it("adds a custom instance name", () => {
    expect(composePageTitle("Settings", "Acme")).toBe("Settings | Acme");
  });
});
