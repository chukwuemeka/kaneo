import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/components/project/error-message";
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { Automation } from "@/fetchers/automation/types";
import { useDeleteAutomation } from "@/hooks/mutations/automation/use-delete-automation";
import { toast } from "@/lib/toast";

type AutomationDeleteDialogProps = {
  projectId: string;
  automation: Automation | null;
  onClose: () => void;
  // Focus target once the dialog closes after a delete (the row and its
  // menu trigger are gone by then).
  focusAfterDelete: () => HTMLElement | null;
};

const NS = "settings:automations";

export function AutomationDeleteDialog({
  projectId,
  automation,
  onClose,
  focusAfterDelete,
}: AutomationDeleteDialogProps) {
  const deleted = useRef(false);
  const { t } = useTranslation();
  const { mutateAsync: remove, isPending } = useDeleteAutomation(projectId);

  const confirm = async () => {
    if (!automation) return;
    try {
      await remove(automation.id);
      deleted.current = true;
      toast.success(t(`${NS}.toast.deleted`));
      onClose();
    } catch (error) {
      toast.error(errorMessage(error, t(`${NS}.toast.error`)));
    }
  };

  return (
    <AlertDialog
      open={!!automation}
      onOpenChange={(open) => !open && onClose()}
    >
      <AlertDialogContent
        finalFocus={() => {
          if (!deleted.current) return true;
          deleted.current = false;
          // Resolved now: an emptied tab has swapped in its empty state.
          return focusAfterDelete() ?? true;
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t(`${NS}.deleteDialog.title`, { name: automation?.name ?? "" })}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t(`${NS}.deleteDialog.description`)}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogClose
            render={<Button variant="outline" size="sm" disabled={isPending} />}
          >
            {t(`${NS}.deleteDialog.cancel`)}
          </AlertDialogClose>
          <Button
            variant="destructive"
            size="sm"
            loading={isPending}
            onClick={confirm}
          >
            {t(`${NS}.deleteDialog.confirm`)}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
