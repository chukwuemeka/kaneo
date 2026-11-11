import { useTranslation } from "react-i18next";
import { Checkbox } from "@/components/ui/checkbox";
import { MemberPicker } from "@/components/automation/pickers/member-picker";

type Recipients = { assignee: boolean; watchers: boolean; userIds: string[] };

type RecipientsFieldsProps = {
  value: Recipients;
  onChange: (value: Recipients) => void;
  invalid?: boolean;
  describedBy?: string;
};

const NS = "settings:automations.actions.recipients";

// Recipients are always workspace members, never typed addresses.
export function RecipientsFields({
  value,
  onChange,
  invalid,
  describedBy,
}: RecipientsFieldsProps) {
  const { t } = useTranslation();
  return (
    <fieldset
      className="flex flex-wrap items-center gap-3 text-sm"
      aria-describedby={describedBy}
      aria-invalid={invalid || undefined}
    >
      <legend className="sr-only">
        {t("settings:automations.fields.recipients")}
      </legend>
      <label className="flex items-center gap-1.5">
        <Checkbox
          checked={value.assignee}
          onCheckedChange={(checked) =>
            onChange({ ...value, assignee: checked === true })
          }
        />
        {t(`${NS}.assignee`)}
      </label>
      <MemberPicker
        multiple
        placeholder={t(`${NS}.members`)}
        value={value.userIds}
        invalid={invalid}
        onChange={(userIds) => onChange({ ...value, userIds })}
      />
    </fieldset>
  );
}
