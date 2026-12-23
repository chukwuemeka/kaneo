type Logos = { logoLight: string | null; logoDark: string | null };

/**
 * The logo for each theme. A logo set for one theme only is used in both;
 * null means the built-in Kaneo mark.
 */
export function selectBrandLogos({ logoLight, logoDark }: Logos) {
  return {
    light: logoLight ?? logoDark,
    dark: logoDark ?? logoLight,
  };
}
