import { useTranslation } from "react-i18next";
import { getColumnIcon } from "@/lib/column";
import { useReferences } from "../references/automation-references";
import { OptionPicker, type OptionPickerProps } from "./option-picker";

type ColumnPickerProps = Omit<OptionPickerProps, "options" | "label"> & {
  label?: string;
  // Adds an option with an empty value, e.g. "any column".
  emptyOption?: string;
};

export function ColumnPicker({
  emptyOption,
  label,
  ...props
}: ColumnPickerProps) {
  const { t } = useTranslation();
  const { columns } = useReferences();
  const options = [
    ...(emptyOption ? [{ value: "", label: emptyOption, pinned: true }] : []),
    ...columns.map((column) => ({
      value: column.id,
      label: column.name,
      icon: getColumnIcon(column.slug, column.isFinal, column.icon),
    })),
  ];
  return (
    <OptionPicker
      label={label ?? t("settings:automations.references.column")}
      options={options}
      {...props}
    />
  );
}
