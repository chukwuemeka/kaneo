import i18next from "i18next";
import { describe, expect, it } from "vite-plus/test";
import enUS from "../../../../../i18n/en-US.json";
import {
  applyInstanceNameVariable,
  DEFAULT_I18N_VARIABLES,
} from "./instance-name-variable";

async function create() {
  const instance = i18next.createInstance();
  await instance.init({
    lng: "en-US",
    resources: {
      "en-US": { translation: { hello: "Welcome to {{instanceName}}" } },
    },
    interpolation: {
      escapeValue: false,
      defaultVariables: { ...DEFAULT_I18N_VARIABLES },
    },
  });
  return instance;
}

function flatten(value: unknown, prefix = ""): [string, string][] {
  if (typeof value === "string") return [[prefix, value]];
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([key, child]) =>
    flatten(child, prefix ? `${prefix}.${key}` : key),
  );
}

describe("instance name variable", () => {
  it("falls back to Kaneo and follows the configured name", async () => {
    const instance = await create();
    expect(instance.t("hello")).toBe("Welcome to Kaneo");
    applyInstanceNameVariable(instance, "Acme");
    expect(instance.t("hello")).toBe("Welcome to Acme");
  });

  it("notifies subscribers only when the name changes", async () => {
    const instance = await create();
    let events = 0;
    instance.on("languageChanged", () => {
      events += 1;
    });
    applyInstanceNameVariable(instance, "Acme");
    applyInstanceNameVariable(instance, "Acme");
    expect(events).toBe(1);
  });

  it("leaves no placeholder unresolved in the en-US strings", async () => {
    const instance = i18next.createInstance();
    await instance.init({
      lng: "en-US",
      resources: { "en-US": { translation: enUS } },
      interpolation: {
        escapeValue: false,
        defaultVariables: { ...DEFAULT_I18N_VARIABLES },
      },
    });
    const withName = flatten(enUS).filter(([, v]) =>
      v.includes("{{instanceName}}"),
    );
    expect(withName.length).toBeGreaterThan(0);
    for (const [key] of withName) {
      expect(
        instance.t(key, { interpolation: { skipOnVariables: false } }),
      ).not.toContain("{{");
    }
  });
});
