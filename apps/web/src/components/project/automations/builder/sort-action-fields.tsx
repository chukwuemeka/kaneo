import { useTranslation } from "react-i18next";
import type { AutomationAction } from "@/fetchers/automation/types";
import { ColumnPicker } from "@/components/automation/pickers/column-picker";
import { CustomFieldPicker } from "@/components/automation/pickers/custom-field-picker";
import { OptionPicker } from "@/components/automation/pickers/option-picker";

type SortColumnAction = Extract<AutomationAction, { type: "sort_column" }>;

type SortActionFieldsProps = {
  action: SortColumnAction;
  onChange: (action: SortColumnAction) => void;
  invalid?: boolean;
  describedBy?: string;
};

const NS = "settings:automations.actions";
const SORT_OPTIONS = [
  ["due_date", "dueDate"],
  ["priority", "priority"],
  ["created_at", "createdAt"],
  ["title", "title"],
  ["custom_field", "customFieldOption"],
] as const;

export function SortActionFields({
  action,
  onChange,
  invalid,
  describedBy,
}: SortActionFieldsProps) {
  const { t } = useTranslation();
  return (
    <>
      <ColumnPicker
        emptyOption={t(`${NS}.allColumns`)}
        value={[action.columnId ?? ""]}
        onChange={([columnId]) =>
          onChange({ ...action, columnId: columnId || undefined })
        }
      />
      <OptionPicker
        label={t("settings:automations.fields.sortField")}
        options={SORT_OPTIONS.map(([value, key]) => ({
          value,
          label: t(`${NS}.sortBy.${key}`),
        }))}
        value={[action.by]}
        onChange={([by]) =>
          by &&
          onChange({
            ...action,
            by: by as SortColumnAction["by"],
            fieldId: by === "custom_field" ? action.fieldId : undefined,
          })
        }
      />
      {action.by === "custom_field" ? (
        <CustomFieldPicker
          types={["number"]}
          value={action.fieldId ? [action.fieldId] : []}
          invalid={invalid}
          describedBy={describedBy}
          onChange={([fieldId]) => onChange({ ...action, fieldId })}
        />
      ) : null}
      <OptionPicker
        label={t("settings:automations.fields.sortDirection")}
        options={(["asc", "desc"] as const).map((direction) => ({
          value: direction,
          label: t(`${NS}.sortDirection.${direction}`),
        }))}
        value={[action.direction ?? "asc"]}
        onChange={([direction]) =>
          direction &&
          onChange({ ...action, direction: direction as "asc" | "desc" })
        }
      />
    </>
  );
}
