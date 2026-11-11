import { useTranslation } from "react-i18next";
import { resolveLabelColor } from "@/lib/label-color";
import { useReferences } from "../references/automation-references";
import { OptionPicker, type OptionPickerProps } from "./option-picker";

type LabelPickerProps = Omit<OptionPickerProps, "options" | "label">;

export function LabelPicker(props: LabelPickerProps) {
  const { t } = useTranslation();
  const { labels } = useReferences();
  return (
    <OptionPicker
      label={t("settings:automations.references.label")}
      options={labels.map((label) => ({
        value: label.id,
        label: label.name,
        icon: (
          <span
            aria-hidden
            className="size-2 shrink-0 rounded-full"
            style={{ backgroundColor: resolveLabelColor(label.color) }}
          />
        ),
      }))}
      {...props}
    />
  );
}
