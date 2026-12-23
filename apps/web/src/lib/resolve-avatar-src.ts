import { resolveApiAssetSrc } from "./resolve-api-asset-src";

export function resolveAvatarSrc(src: string | undefined) {
  return resolveApiAssetSrc(src);
}

export default resolveAvatarSrc;
