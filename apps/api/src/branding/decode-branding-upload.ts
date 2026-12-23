import {
  hasMagicBytes,
  isAvatarMimeType,
  normalizeAvatarMimeType,
  stripDataUrlPrefix,
} from "../user/avatar";

export const MAX_BRANDING_BYTES = 1024 * 1024;
const MAX_BRANDING_BASE64_CHARS = Math.ceil(MAX_BRANDING_BYTES / 3) * 4;
export const MAX_BRANDING_INPUT_CHARS = MAX_BRANDING_BASE64_CHARS + 1024;
export const MAX_BRANDING_REQUEST_BYTES = 1280 * 1024;

const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

function sizeError() {
  return new Error(
    `Image exceeds the maximum size of ${MAX_BRANDING_BYTES / 1024}KB.`,
  );
}

/** PNG, JPEG or WebP only; the bytes must match the declared type (no SVG). */
export function decodeBrandingUpload(input: {
  contentType: string;
  data: string;
}) {
  if (input.data.length > MAX_BRANDING_INPUT_CHARS) throw sizeError();
  const mimeType = normalizeAvatarMimeType(input.contentType);
  if (!isAvatarMimeType(mimeType)) {
    throw new Error(
      "Unsupported image type. Upload a PNG, JPEG, or WebP image.",
    );
  }
  const payload = stripDataUrlPrefix(input.data).replace(/\s+/g, "");
  if (payload.length > MAX_BRANDING_BASE64_CHARS) throw sizeError();
  if (!payload || !BASE64_PATTERN.test(payload) || payload.length % 4 !== 0) {
    throw new Error("Image data must be base64 encoded.");
  }
  const bytes = Buffer.from(payload, "base64");
  if (bytes.length === 0) throw new Error("Image data must not be empty.");
  if (bytes.length > MAX_BRANDING_BYTES) throw sizeError();
  if (!hasMagicBytes(mimeType, bytes)) {
    throw new Error(`Image data does not match the declared ${mimeType} type.`);
  }
  return { mimeType, bytes };
}
