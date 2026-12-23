import { useTranslation } from "react-i18next";
import { OptionPicker } from "@/components/automation/pickers/option-picker";
import type { AutomationAction } from "@/fetchers/automation/types";

type PlaceInColumnAction = Extract<
  AutomationAction,
  { type: "place_in_column" }
>;

type PlaceActionFieldsProps = {
  action: PlaceInColumnAction;
  onChange: (action: PlaceInColumnAction) => void;
};

export function PlaceActionFields({
  action,
  onChange,
}: PlaceActionFieldsProps) {
  const { t } = useTranslation();
  return (
    <OptionPicker
      label={t("settings:automations.fields.placement")}
      options={(["top", "bottom"] as const).map((placement) => ({
        value: placement,
        label: t(`settings:automations.actions.placement.${placement}`),
      }))}
      value={[action.placement]}
      onChange={([placement]) =>
        placement &&
        onChange({ ...action, placement: placement as "top" | "bottom" })
      }
    />
  );
}
