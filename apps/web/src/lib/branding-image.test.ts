import { describe, expect, it } from "vite-plus/test";
import {
  checkBrandingFile,
  MAX_BRANDING_BYTES,
  readBrandingFile,
} from "./branding-image";

const file = (type: string, size = 4) =>
  new File([new Uint8Array(size)], "x", { type });

describe("branding image checks", () => {
  it("accepts PNG, JPEG and WebP within 1 MB", () => {
    for (const type of ["image/png", "image/jpeg", "image/webp"]) {
      expect(checkBrandingFile(file(type))).toBeNull();
    }
  });

  it("rejects SVG and other types", () => {
    expect(checkBrandingFile(file("image/svg+xml"))).toBe("type");
    expect(checkBrandingFile(file(""))).toBe("type");
  });

  it("rejects files over 1 MB", () => {
    expect(checkBrandingFile(file("image/png", MAX_BRANDING_BYTES + 1))).toBe(
      "size",
    );
  });

  it("reads base64 data and the content type", async () => {
    const result = await readBrandingFile(
      new File([new Uint8Array([1, 2, 3])], "x", { type: "image/png" }),
    );
    expect(result).toEqual({ contentType: "image/png", data: "AQID" });
  });
});
