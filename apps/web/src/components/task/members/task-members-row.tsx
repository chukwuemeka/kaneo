import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import useAuth from "@/components/providers/auth-provider/hooks/use-auth";
import { useAddTaskMember } from "@/hooks/mutations/task/use-add-task-member";
import { useRemoveTaskMember } from "@/hooks/mutations/task/use-remove-task-member";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { toast } from "@/lib/toast";
import type Task from "@/types/task";
import { PropertyRow } from "../properties/property-row";
import { AddMemberPicker } from "./add-member-picker";
import { MemberChip } from "./member-chip";

type TaskMembersRowProps = {
  task: Task;
  workspaceId: string;
};

export function TaskMembersRow({ task, workspaceId }: TaskMembersRowProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { canUpdateTasks } = useWorkspacePermission();
  const { mutateAsync: addMember } = useAddTaskMember();
  const { mutateAsync: removeMember } = useRemoveTaskMember();
  const members = task.members ?? [];
  const canEdit = canUpdateTasks();
  const isMember = members.some((member) => member.id === user?.id);

  const run = async (action: Promise<unknown>) => {
    try {
      await action;
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("tasks:members.error"),
      );
    }
  };
  const add = (userId: string) => run(addMember({ taskId: task.id, userId }));
  const remove = (userId: string) =>
    run(removeMember({ taskId: task.id, userId }));

  return (
    <PropertyRow label={t("tasks:members.label")} align="start">
      <div className="flex min-h-7.5 min-w-0 flex-1 flex-wrap items-center gap-1.5 px-2">
        {members.map((member) => (
          <MemberChip
            key={member.id}
            name={member.name}
            image={member.image}
            onRemove={canEdit ? () => remove(member.id) : undefined}
          />
        ))}
        {members.length === 0 && !canEdit && (
          <span className="text-[13px] text-muted-foreground">
            {t("tasks:members.none")}
          </span>
        )}
        {canEdit && (
          <>
            <AddMemberPicker
              workspaceId={workspaceId}
              projectId={task.projectId}
              memberIds={members.map((member) => member.id)}
              onAdd={add}
            />
            {user?.id && (
              <Button
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-xs"
                onClick={() => (isMember ? remove(user.id) : add(user.id))}
              >
                {isMember ? t("tasks:members.leave") : t("tasks:members.join")}
              </Button>
            )}
          </>
        )}
      </div>
    </PropertyRow>
  );
}
