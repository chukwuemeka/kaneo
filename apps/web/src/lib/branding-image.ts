export const BRANDING_KINDS = ["logo_light", "logo_dark", "icon"] as const;
export type BrandingKind = (typeof BRANDING_KINDS)[number];

export const MAX_BRANDING_BYTES = 1024 * 1024;
export const BRANDING_ACCEPT = "image/png,image/jpeg,image/webp";

const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/webp"];

/** Why a file can't be used, or null when it can. The API checks again. */
export function checkBrandingFile(file: File): "type" | "size" | null {
  if (!ALLOWED_TYPES.includes(file.type)) return "type";
  if (file.size > MAX_BRANDING_BYTES) return "size";
  return null;
}

export async function readBrandingFile(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  return { contentType: file.type, data: btoa(binary) };
}
