import type { i18n as I18n } from "i18next";

export const DEFAULT_INSTANCE_NAME = "Kaneo";

/** Values every translation can interpolate without passing them. */
export const DEFAULT_I18N_VARIABLES = { instanceName: DEFAULT_INSTANCE_NAME };

/**
 * Make `{{instanceName}}` resolve to the configured name in every `t()` call,
 * then re-render the translated components.
 */
export function applyInstanceNameVariable(
  instance: I18n,
  instanceName: string,
) {
  const interpolation = (instance.options.interpolation ??= {});
  if (interpolation.defaultVariables?.instanceName === instanceName) return;
  interpolation.defaultVariables = {
    ...interpolation.defaultVariables,
    instanceName,
  };
  instance.emit("languageChanged", instance.language);
}
