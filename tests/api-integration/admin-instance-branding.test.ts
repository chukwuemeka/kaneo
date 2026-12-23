import { beforeEach, describe, expect, it } from "vite-plus/test";
import { createApp } from "../../apps/api/src/index";
import { loadBrand } from "../../apps/api/src/branding/load-brand";
import { invalidateInstanceSettings } from "../../apps/api/src/instance-settings/get-instance-settings";
import { resetTestDatabase } from "./helpers/database";
import { signInWithRole } from "./helpers/admin/instance-roles";
import { readAuditLog } from "./helpers/admin/read-audit-log";

const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from("branding-test"),
]);

function upload(contentType: string, bytes: Buffer) {
  return { contentType, data: bytes.toString("base64") };
}

async function setUp() {
  const { app } = createApp();
  const admin = await signInWithRole(app, "admin");
  return { app, admin };
}

beforeEach(async () => {
  await resetTestDatabase();
  invalidateInstanceSettings();
});

describe("instance branding API", () => {
  it("serves an uploaded image publicly with caching headers", async () => {
    const { app, admin } = await setUp();
    const put = await admin.api("/branding/logo_light", {
      method: "PUT",
      body: upload("image/png", PNG),
    });
    expect(put.status).toBe(200);
    const saved = (await put.json()) as { kind: string; url: string };
    expect(saved).toMatchObject({ kind: "logo_light", size: PNG.length });
    expect(saved.url).toMatch(/^\/api\/branding\/logo_light\?v=\d+$/);

    const get = await app.request("/api/branding/logo_light");
    expect(get.status).toBe(200);
    expect(get.headers.get("content-type")).toBe("image/png");
    expect(get.headers.get("x-content-type-options")).toBe("nosniff");
    expect(get.headers.get("cache-control")).toContain("must-revalidate");
    const etag = get.headers.get("etag");
    expect(etag).toBeTruthy();
    expect(Buffer.from(await get.arrayBuffer()).equals(PNG)).toBe(true);

    const cached = await app.request("/api/branding/logo_light", {
      headers: { "if-none-match": etag as string },
    });
    expect(cached.status).toBe(304);

    expect((await readAuditLog()).map((e) => e.action)).toEqual([
      "instance.branding_updated",
    ]);
  });

  it("rejects non-admins and API-less requests", async () => {
    const { app, admin } = await setUp();
    const plain = await signInWithRole(app, "user");
    const body = upload("image/png", PNG);
    expect(
      (await plain.api("/branding/icon", { method: "PUT", body })).status,
    ).toBe(403);
    expect(
      (await plain.api("/branding/icon", { method: "DELETE" })).status,
    ).toBe(403);
    expect(
      (await admin.api("/branding/other", { method: "DELETE" })).status,
    ).toBe(400);
    expect((await app.request("/api/branding/icon")).status).toBe(404);
  });

  it("rejects SVG, mismatched bytes and oversized files", async () => {
    const { admin } = await setUp();
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>');
    for (const body of [
      upload("image/svg+xml", svg),
      upload("image/png", svg),
      upload("image/png", Buffer.from("")),
    ]) {
      expect(
        (await admin.api("/branding/icon", { method: "PUT", body })).status,
      ).toBe(400);
    }
    const big = Buffer.concat([PNG, Buffer.alloc(1024 * 1024)]);
    const response = await admin.api("/branding/icon", {
      method: "PUT",
      body: upload("image/png", big),
    });
    expect([400, 413]).toContain(response.status);
  });

  it("removes an image and reflects branding in config", async () => {
    const { app, admin } = await setUp();
    const fresh = (await (await app.request("/api/config")).json()) as {
      branding: unknown;
      hidePoweredBy: boolean;
    };
    expect(fresh.branding).toEqual({
      logoLight: null,
      logoDark: null,
      icon: null,
    });
    expect(fresh.hidePoweredBy).toBe(false);

    await admin.api("/branding/logo_dark", {
      method: "PUT",
      body: upload("image/png", PNG),
    });
    const patched = await admin.api("/settings", {
      method: "PATCH",
      body: { hidePoweredBy: true },
    });
    expect(await patched.json()).toMatchObject({ hidePoweredBy: true });

    const config = (await (await app.request("/api/config")).json()) as {
      branding: { logoLight: string | null; logoDark: string | null };
      hidePoweredBy: boolean;
    };
    expect(config.hidePoweredBy).toBe(true);
    expect(config.branding.logoLight).toBeNull();
    expect(config.branding.logoDark).toMatch(
      /^\/api\/branding\/logo_dark\?v=\d+$/,
    );

    const removed = await admin.api("/branding/logo_dark", {
      method: "DELETE",
    });
    expect(await removed.json()).toEqual({ removed: true });
    expect((await app.request("/api/branding/logo_dark")).status).toBe(404);
    const again = await admin.api("/branding/logo_dark", { method: "DELETE" });
    expect(await again.json()).toEqual({ removed: false });
  });

  it("serves the default manifest and a branded one", async () => {
    const { app, admin } = await setUp();
    const plain = await app.request("/api/manifest.webmanifest");
    expect(plain.status).toBe(200);
    expect(plain.headers.get("content-type")).toContain(
      "application/manifest+json",
    );
    const defaults = (await plain.json()) as {
      name: string;
      icons: { src: string; purpose: string }[];
    };
    expect(defaults.name).toBe("Kaneo");
    expect(defaults.icons.map((icon) => icon.src)).toEqual([
      "http://localhost:5173/web-app-manifest-192x192.png",
      "http://localhost:5173/web-app-manifest-512x512.png",
    ]);

    await admin.api("/branding/icon", {
      method: "PUT",
      body: upload("image/png", PNG),
    });
    await admin.api("/settings", {
      method: "PATCH",
      body: { instanceName: "Acme Tasks" },
    });
    const branded = (await (
      await app.request("/api/manifest.webmanifest")
    ).json()) as {
      name: string;
      short_name: string;
      icons: { src: string; type: string }[];
    };
    expect(branded.name).toBe("Acme Tasks");
    expect(branded.short_name).toBe("Acme Tasks");
    expect(branded.icons).toHaveLength(1);
    expect(branded.icons[0]?.src).toMatch(
      /^http:\/\/localhost:1337\/api\/branding\/icon\?v=\d+$/,
    );
    expect(branded.icons[0]?.type).toBe("image/png");
  });

  it("gives server-sent messages the name and absolute logo URLs", async () => {
    const { admin } = await setUp();
    expect(await loadBrand()).toEqual({
      name: "Kaneo",
      logoLight: null,
      logoDark: null,
    });

    await admin.api("/branding/logo_light", {
      method: "PUT",
      body: upload("image/png", PNG),
    });
    await admin.api("/settings", {
      method: "PATCH",
      body: { instanceName: "Acme Tasks" },
    });
    const brand = await loadBrand();
    expect(brand.name).toBe("Acme Tasks");
    expect(brand.logoLight).toMatch(
      /^http:\/\/localhost:1337\/api\/branding\/logo_light\?v=\d+$/,
    );
    expect(brand.logoDark).toBeNull();
  });
});
