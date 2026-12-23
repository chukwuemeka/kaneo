import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { getInitials } from "@/lib/get-initials";

type MemberChipProps = {
  name: string;
  image: string | null;
  onRemove?: () => void;
};

export function MemberChip({ name, image, onRemove }: MemberChipProps) {
  const { t } = useTranslation();
  const avatar = (
    <Avatar className="size-5 shrink-0">
      <AvatarImage src={image ?? ""} alt="" />
      <AvatarFallback className="border border-avatar-border bg-avatar font-semibold text-[8px] text-avatar-foreground">
        {getInitials(name)}
      </AvatarFallback>
    </Avatar>
  );

  if (!onRemove) {
    return (
      <span title={name} className="inline-flex">
        {avatar}
      </span>
    );
  }

  return (
    <button
      type="button"
      title={name}
      aria-label={t("tasks:members.remove", { name })}
      onClick={onRemove}
      className="group/member relative inline-flex rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {avatar}
      <span className="absolute inset-0 hidden items-center justify-center rounded-full bg-background/80 group-hover/member:flex group-focus-visible/member:flex">
        <X className="size-3" aria-hidden="true" />
      </span>
    </button>
  );
}
