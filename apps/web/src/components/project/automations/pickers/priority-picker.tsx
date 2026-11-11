import { useTranslation } from "react-i18next";
import { PRIORITIES } from "../model/catalog";
import { OptionPicker, type OptionPickerProps } from "./option-picker";

type PriorityPickerProps = Omit<OptionPickerProps, "options" | "label">;

export function PriorityPicker(props: PriorityPickerProps) {
  const { t } = useTranslation();
  return (
    <OptionPicker
      label={t("tasks:priority.label", { defaultValue: "Priority" })}
      options={PRIORITIES.map((priority) => ({
        value: priority,
        label: t(`tasks:priority.${priority}`),
      }))}
      {...props}
    />
  );
}
