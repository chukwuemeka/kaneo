import { useTranslation } from "react-i18next";
import { MemberPicker } from "@/components/automation/pickers/member-picker";
import { Checkbox } from "@/components/ui/checkbox";
import type { AutomationAction } from "@/fetchers/automation/types";

type Action = Extract<AutomationAction, { type: "add_members" }>;

type AddMembersFieldsProps = {
  action: Action;
  // Due-date rules have no actor to add.
  hideActor?: boolean;
  onChange: (action: Action) => void;
  invalid?: boolean;
  describedBy?: string;
};

const NS = "settings:automations.actions";

export function AddMembersFields({
  action,
  hideActor,
  onChange,
  invalid,
  describedBy,
}: AddMembersFieldsProps) {
  const { t } = useTranslation();
  return (
    <fieldset
      className="flex flex-wrap items-center gap-3 text-sm"
      aria-describedby={describedBy}
      aria-invalid={invalid || undefined}
    >
      <legend className="sr-only">{t(`${NS}.addMembers`)}</legend>
      <MemberPicker
        multiple
        placeholder={t(`${NS}.recipients.members`)}
        value={action.users}
        invalid={invalid}
        onChange={(users) => onChange({ ...action, users })}
      />
      <label className="flex items-center gap-1.5">
        <Checkbox
          checked={action.originator === true}
          onCheckedChange={(checked) =>
            onChange({ ...action, originator: checked === true })
          }
        />
        {t(`${NS}.recipients.originator`)}
      </label>
      {hideActor ? null : (
        <label className="flex items-center gap-1.5">
          <Checkbox
            checked={action.actor === true}
            onCheckedChange={(checked) =>
              onChange({ ...action, actor: checked === true })
            }
          />
          {t(`${NS}.addMembersActorOption`)}
        </label>
      )}
    </fieldset>
  );
}
