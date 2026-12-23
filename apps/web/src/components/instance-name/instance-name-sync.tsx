import { useEffect } from "react";
import { i18n } from "@/lib/i18n";
import { applyInstanceNameVariable } from "@/lib/i18n/instance-name-variable";
import useGetConfig from "@/hooks/queries/config/use-get-config";
import { useInstanceNameStore } from "@/store/instance-name";

/** Keeps page titles and `{{instanceName}}` in translations in step with the configured name. */
export function InstanceNameSync() {
  const { data: config } = useGetConfig();
  const setInstanceName = useInstanceNameStore(
    (state) => state.setInstanceName,
  );
  const instanceName = config?.instanceName;

  useEffect(() => {
    if (!instanceName) return;
    setInstanceName(instanceName);
    applyInstanceNameVariable(i18n, instanceName);
  }, [instanceName, setInstanceName]);

  return null;
}
