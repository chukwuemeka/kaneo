import { useTranslation } from "react-i18next";
import { useReferences } from "../references/automation-references";
import { OptionPicker, type OptionPickerProps } from "./option-picker";

type ChannelPickerProps = Omit<OptionPickerProps, "options" | "label">;

export function ChannelPicker(props: ChannelPickerProps) {
  const { t } = useTranslation();
  const { channels } = useReferences();
  if (channels.length === 0) {
    return (
      <p className="text-muted-foreground text-xs">
        {t("settings:automations.actions.noChannel")}
      </p>
    );
  }
  return (
    <OptionPicker
      label={t("settings:automations.references.channel")}
      options={channels.map((channel) => ({
        value: channel.id,
        label: channel.name,
      }))}
      {...props}
    />
  );
}
