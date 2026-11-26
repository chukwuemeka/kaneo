import { useTranslation } from "react-i18next";
import { getColumnIcon } from "@/lib/column";
import { useReferenceColumns } from "../references/use-reference-columns";
import { OptionPicker, type OptionPickerProps } from "./option-picker";

type ColumnPickerProps = Omit<OptionPickerProps, "options" | "label"> & {
  label?: string;
  // Adds an option with an empty value, e.g. "any column".
  emptyOption?: string;
  // Lists another project's columns, e.g. a move target. Empty means none
  // chosen yet.
  projectId?: string;
};

export function ColumnPicker({
  emptyOption,
  label,
  projectId,
  ...props
}: ColumnPickerProps) {
  const { t } = useTranslation();
  const { items: columns } = useReferenceColumns(true, projectId);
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
