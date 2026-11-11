import { useTranslation } from "react-i18next";
import { Input } from "@/components/ui/input";
import type { AutomationCondition } from "@/fetchers/automation/types";
import { type Priority } from "@/components/automation/model/catalog";
import { ColumnPicker } from "@/components/automation/pickers/column-picker";
import { CustomFieldPicker } from "@/components/automation/pickers/custom-field-picker";
import { LabelPicker } from "@/components/automation/pickers/label-picker";
import { MemberPicker } from "@/components/automation/pickers/member-picker";
import { OptionPicker } from "@/components/automation/pickers/option-picker";
import { PriorityPicker } from "@/components/automation/pickers/priority-picker";

type ConditionValueProps = {
  condition: AutomationCondition;
  onChange: (condition: AutomationCondition) => void;
  invalid?: boolean;
  describedBy?: string;
};

const NS = "settings:automations";

// The value slot after a condition's verb, using the shared pickers.
export function ConditionValue({
  condition,
  onChange,
  invalid,
  describedBy,
}: ConditionValueProps) {
  const { t } = useTranslation();
  const slot = { invalid, describedBy };

  switch (condition.type) {
    case "column_is":
    case "column_is_not":
      return (
        <ColumnPicker
          multiple
          value={condition.columnIds}
          onChange={(columnIds) => onChange({ ...condition, columnIds })}
          {...slot}
        />
      );
    case "column_is_final":
      return (
        <OptionPicker
          label={t(`${NS}.conditions.columnIsFinal`)}
          options={[
            { value: "yes", label: t(`${NS}.conditions.finalChoice.yes`) },
            { value: "no", label: t(`${NS}.conditions.finalChoice.no`) },
          ]}
          value={[condition.value ? "yes" : "no"]}
          onChange={([choice]) =>
            onChange({ ...condition, value: choice === "yes" })
          }
        />
      );
    case "has_label":
    case "lacks_label":
      return (
        <LabelPicker
          value={[condition.labelId]}
          onChange={([labelId = ""]) => onChange({ ...condition, labelId })}
          {...slot}
        />
      );
    case "assignee_is":
    case "triggered_by_user":
      return (
        <MemberPicker
          multiple
          value={condition.userIds}
          onChange={(userIds) => onChange({ ...condition, userIds })}
          {...slot}
        />
      );
    case "priority_is":
      return (
        <PriorityPicker
          multiple
          value={condition.priorities}
          onChange={(priorities) =>
            onChange({ ...condition, priorities: priorities as Priority[] })
          }
          {...slot}
        />
      );
    case "due_date_within":
      return (
        <Input
          type="number"
          min={0}
          max={365}
          size="sm"
          className="w-20"
          aria-label={t(`${NS}.fields.days`)}
          value={String(condition.days)}
          onChange={(event) =>
            onChange({
              ...condition,
              days: Math.max(
                0,
                Math.min(365, Math.trunc(Number(event.target.value)) || 0),
              ),
            })
          }
        />
      );
    case "custom_field_equals":
      return (
        <>
          <CustomFieldPicker
            value={[condition.fieldId]}
            onChange={([fieldId = ""]) => onChange({ ...condition, fieldId })}
            {...slot}
          />
          <Input
            size="sm"
            className="w-40"
            maxLength={5000}
            aria-label={t(`${NS}.fields.value`)}
            value={condition.value}
            onChange={(event) =>
              onChange({ ...condition, value: event.target.value })
            }
          />
        </>
      );
    case "custom_field_is_empty":
      return (
        <CustomFieldPicker
          value={[condition.fieldId]}
          onChange={([fieldId = ""]) => onChange({ ...condition, fieldId })}
          {...slot}
        />
      );
    default:
      return null;
  }
}
