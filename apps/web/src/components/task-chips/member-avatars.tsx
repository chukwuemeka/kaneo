import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useGetActiveWorkspaceUsers } from "@/hooks/queries/workspace-users/use-get-active-workspace-users";
import { getInitials } from "@/lib/get-initials";
import { useUserPreferencesStore } from "@/store/user-preferences";
import type Task from "@/types/task";
import { visibleMemberIds } from "./visible-member-ids";

const MAX_AVATARS = 3;

type MemberAvatarsProps = {
  task: Pick<Task, "memberIds" | "userId">;
  workspaceId: string;
  avatarClassName?: string;
};

/**
 * Overlapping avatars for a card's members. Names come from the workspace
 * members query the card already shares, so this adds no request per card.
 */
export function MemberAvatars({
  task,
  workspaceId,
  avatarClassName = "size-4.5",
}: MemberAvatarsProps) {
  const { t } = useTranslation();
  const showMembers = useUserPreferencesStore((state) => state.showMembers);
  const { data: workspaceUsers } = useGetActiveWorkspaceUsers(workspaceId);
  const { memberIds, userId: assigneeId } = task;
  const people = useMemo(() => {
    const members = workspaceUsers?.members ?? [];
    return visibleMemberIds(memberIds, assigneeId).flatMap((id) => {
      const member = members.find((candidate) => candidate.userId === id);
      return member
        ? [{ id, name: member.user?.name, image: member.user?.image }]
        : [];
    });
  }, [workspaceUsers, memberIds, assigneeId]);

  if (!showMembers || people.length === 0) return null;

  const shown = people.slice(0, MAX_AVATARS);
  const extra = people.length - shown.length;
  const names = people.map((person) => person.name ?? "").join(", ");

  return (
    <span
      role="group"
      aria-label={t("tasks:members.onCard", { names })}
      title={names}
      className="flex shrink-0 items-center -space-x-1.5"
    >
      {shown.map((person) => (
        <Avatar
          key={person.id}
          className={`${avatarClassName} shrink-0 ring-2 ring-board-card`}
        >
          <AvatarImage src={person.image ?? ""} alt="" />
          <AvatarFallback className="border border-avatar-border bg-avatar font-semibold text-[8px] text-avatar-foreground">
            {getInitials(person.name)}
          </AvatarFallback>
        </Avatar>
      ))}
      {extra > 0 && (
        <span
          className={`${avatarClassName} flex shrink-0 items-center justify-center rounded-full border border-avatar-border bg-avatar font-semibold text-[8px] text-avatar-foreground ring-2 ring-board-card`}
        >
          +{extra}
        </span>
      )}
    </span>
  );
}
