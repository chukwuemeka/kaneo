import { useTranslation } from "react-i18next";
import { useReferenceFields } from "../references/use-reference-fields";
import { OptionPicker, type OptionPickerProps } from "./option-picker";

type CustomFieldPickerProps = Omit<OptionPickerProps, "options" | "label"> & {
  // Limit to fields of these types, e.g. ["number"] for sorting.
  types?: string[];
};

export function CustomFieldPicker({ types, ...props }: CustomFieldPickerProps) {
  const { t } = useTranslation();
  const { items: fields } = useReferenceFields();
  return (
    <OptionPicker
      label={t("settings:automations.fields.field")}
      options={fields
        .filter((field) => !types || types.includes(field.type))
        .map((field) => ({ value: field.id, label: field.name }))}
      {...props}
    />
  );
}
