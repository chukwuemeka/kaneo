import { Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { OptionMenu } from "@/components/common/option-menu/option-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import useGetProjectMembers from "@/hooks/queries/workspace-users/use-get-project-members";
import { getInitials } from "@/lib/get-initials";

type AddMemberPickerProps = {
  workspaceId: string;
  projectId: string;
  memberIds: string[];
  onAdd: (userId: string) => void;
};

export function AddMemberPicker({
  workspaceId,
  projectId,
  memberIds,
  onAdd,
}: AddMemberPickerProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  // Same source as the assignee picker: people who can open this project.
  const { data: candidates = [] } = useGetProjectMembers({
    workspaceId,
    projectId,
  });

  const options = candidates
    .filter((member) => !memberIds.includes(member.id))
    .map((member) => ({
      value: member.id,
      label: member.name || member.email || "",
      icon: (
        <Avatar className="size-4">
          <AvatarImage src={member.image ?? ""} alt="" />
          <AvatarFallback className="text-[8px]">
            {getInitials(member.name)}
          </AvatarFallback>
        </Avatar>
      ),
    }));

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={t("tasks:members.add")}
        title={t("tasks:members.add")}
        className="inline-flex size-5 items-center justify-center rounded-full border border-dashed text-muted-foreground outline-none hover:bg-accent focus-visible:bg-accent"
      >
        <Plus className="size-3" aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent className="w-60 p-0" align="start">
        <OptionMenu
          label={t("tasks:members.label")}
          placeholder={t("tasks:members.searchPlaceholder")}
          options={options}
          onSelect={(userId) => {
            setOpen(false);
            onAdd(userId);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
