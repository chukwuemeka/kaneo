import { useTranslation } from "react-i18next";
import { Checkbox } from "@/components/ui/checkbox";
import { MemberPicker } from "@/components/automation/pickers/member-picker";

type Recipients = {
  assignee: boolean;
  originator: boolean;
  mentioned: boolean;
  userIds: string[];
};

type RecipientsFieldsProps = {
  value: Recipients;
  // Mentions only exist when a comment starts the run.
  commentTrigger?: boolean;
  onChange: (value: Recipients) => void;
  invalid?: boolean;
  describedBy?: string;
};

const NS = "settings:automations.actions.recipients";

// Recipients are always workspace members, never typed addresses.
export function RecipientsFields({
  value,
  commentTrigger,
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
      <label className="flex items-center gap-1.5">
        <Checkbox
          checked={value.originator}
          onCheckedChange={(checked) =>
            onChange({ ...value, originator: checked === true })
          }
        />
        {t(`${NS}.originator`)}
      </label>
      {commentTrigger ? (
        <label className="flex items-center gap-1.5">
          <Checkbox
            checked={value.mentioned}
            onCheckedChange={(checked) =>
              onChange({ ...value, mentioned: checked === true })
            }
          />
          {t(`${NS}.mentioned`)}
        </label>
      ) : null}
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
