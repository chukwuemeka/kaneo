import { describe, expect, it } from "vite-plus/test";
import { brandCopy, brandText } from "./brand-copy";

describe("brandText", () => {
  it("swaps the whole word and hyphenated compounds", () => {
    expect(brandText("Sign in to Kaneo", "Acme")).toBe("Sign in to Acme");
    expect(brandText("Kaneo-konto", "Acme")).toBe("Acme-konto");
    expect(brandText("Kaneo アカウント", "Acme")).toBe("Acme アカウント");
  });

  it("leaves product names, headers and other words alone", () => {
    expect(brandText("Kaneo Cloud trial", "Acme")).toBe("Kaneo Cloud trial");
    expect(brandText("X-Kaneo-Signature", "Acme")).toBe("X-Kaneo-Signature");
    expect(brandText("Kaneos", "Acme")).toBe("Kaneos");
  });

  it("inserts the name literally", () => {
    expect(brandText("Kaneo", "Acme $&")).toBe("Acme $&");
  });
});

describe("brandCopy", () => {
  it("maps nested strings and function results", () => {
    const copy = {
      title: "Hello Kaneo",
      subtitle: (name?: string) => `Hi ${name}, welcome to Kaneo`,
      list: ["Kaneo"],
    };
    const branded = brandCopy(copy, "Acme");
    expect(branded.title).toBe("Hello Acme");
    expect(branded.subtitle("Jo")).toBe("Hi Jo, welcome to Acme");
    expect(branded.list).toEqual(["Acme"]);
  });

  it("keeps a function's string arguments as given", () => {
    const branded = brandCopy(
      { subtitle: (name: string) => `Hi ${name}, welcome to Kaneo` },
      "Acme",
    );
    expect(branded.subtitle("Upgrade Kaneo")).toBe(
      "Hi Upgrade Kaneo, welcome to Acme",
    );
  });

  it("returns the copy untouched for the default name", () => {
    const copy = { title: "Kaneo" };
    expect(brandCopy(copy, "Kaneo")).toBe(copy);
  });
});
