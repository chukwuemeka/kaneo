import { useTranslation } from "react-i18next";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsSection } from "@/components/settings/settings-section";
import type {
  AdminSettings,
  AdminSettingsChange,
} from "@/fetchers/admin/settings-types";
import useGetConfig from "@/hooks/queries/config/use-get-config";
import { BrandingSlot } from "./branding-slot";
import { SettingSwitchRow } from "./setting-switch-row";

type BrandingSectionProps = {
  settings: AdminSettings;
  pending: boolean;
  onChange: (change: AdminSettingsChange) => void;
};

export function BrandingSection({
  settings,
  pending,
  onChange,
}: BrandingSectionProps) {
  const { t } = useTranslation();
  const { data: config } = useGetConfig();
  const branding = config?.branding;

  return (
    <SettingsSection title={t("settings:adminSettings.branding.title")}>
      <SettingsCard>
        <BrandingSlot kind="logo_light" url={branding?.logoLight ?? null} />
        <BrandingSlot kind="logo_dark" url={branding?.logoDark ?? null} />
        <BrandingSlot kind="icon" url={branding?.icon ?? null} />
        <SettingSwitchRow
          title={t("settings:adminSettings.branding.hidePoweredBy")}
          checked={settings.hidePoweredBy}
          disabled={pending}
          onCheckedChange={(hidePoweredBy) => onChange({ hidePoweredBy })}
        />
      </SettingsCard>
    </SettingsSection>
  );
}
