const DEFAULT_BRAND = "Kaneo";

export type BrandSnapshot = {
  name: string;
  /** Absolute URLs of the uploaded logos, or null for the default mark. */
  logos: { light: string; dark: string } | null;
};

type BrandSource = {
  name?: string | null;
  logoLight?: string | null;
  logoDark?: string | null;
};

let resolveBrand: () => Promise<BrandSource | null | undefined> = async () =>
  null;

/** Let the API supply the instance name and logos shown in emails. */
export function setBrandResolver(
  resolver: () => Promise<BrandSource | null | undefined>,
) {
  resolveBrand = resolver;
}

/** Name-only form of `setBrandResolver`. */
export function setBrandNameResolver(
  resolver: () => Promise<string | null | undefined>,
) {
  resolveBrand = async () => ({ name: await resolver() });
}

/** Take one immutable branding snapshot for an outgoing email. */
export async function loadBrand(): Promise<BrandSnapshot> {
  let source: BrandSource | null | undefined;
  try {
    source = await resolveBrand();
  } catch {
    source = null;
  }
  const light = source?.logoLight || source?.logoDark || null;
  const dark = source?.logoDark || source?.logoLight || null;
  return {
    name: source?.name?.trim() || DEFAULT_BRAND,
    logos: light && dark ? { light, dark } : null,
  };
}

export async function loadBrandName() {
  return (await loadBrand()).name;
}

export type EmailSubject = string | ((instanceName: string) => string);
