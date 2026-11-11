import { useTranslation } from "react-i18next";
import { assigneeMenuOptions } from "@/components/task/menus/assignee-menu-options";
import { useReferenceMembers } from "../references/use-reference-members";
import { OptionPicker, type OptionPickerProps } from "./option-picker";

type MemberPickerProps = Omit<OptionPickerProps, "options" | "label">;

export function MemberPicker(props: MemberPickerProps) {
  const { t } = useTranslation();
  const { items: members } = useReferenceMembers();
  // Drop the "unassigned" entry the task menus put first.
  const options = assigneeMenuOptions(members, undefined, "").filter(
    (option) => option.value !== "",
  );
  return (
    <OptionPicker
      label={t("settings:automations.references.member")}
      options={options}
      {...props}
    />
  );
}
