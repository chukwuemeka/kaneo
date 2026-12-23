import { getInstanceSettings } from "./get-instance-settings";
import { DEFAULT_INSTANCE_NAME } from "./resolve-instance-settings";

/** The configured name for message copy; Kaneo if settings can't be read. */
export async function getInstanceName() {
  try {
    return (await getInstanceSettings()).instanceName;
  } catch {
    return DEFAULT_INSTANCE_NAME;
  }
}
