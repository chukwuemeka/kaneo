export const DEFAULT_INSTANCE_NAME = "Kaneo";

/** `Title | Name`, or just the title when the instance keeps the default name. */
export function composePageTitle(title: string, instanceName: string) {
  return instanceName === DEFAULT_INSTANCE_NAME
    ? title
    : `${title} | ${instanceName}`;
}
