import { useTranslation } from "react-i18next";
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
import { useDescribeAutomation } from "../references/use-describe-automation";
import type { AutomationButton } from "./merge-button-states";
import type { PendingRun } from "./use-button-runner";

type ButtonRunConfirmDialogProps = {
  pending: PendingRun | null;
  onConfirm: () => void;
  onCancel: () => void;
};

const NS = "tasks:automationButtons.confirm";

// Asks before a destructive button or a board run on more than one task:
// what will change, on how many tasks, and that there is no undo.
export function ButtonRunConfirmDialog({
  pending,
  onConfirm,
  onCancel,
}: ButtonRunConfirmDialogProps) {
  const { t } = useTranslation();
  const count = pending?.count;

  return (
    <AlertDialog
      open={pending !== null}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t(`${NS}.title`, { name: pending?.button.name ?? "" })}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {count != null
              ? t(`${NS}.descriptionBoard`, { count })
              : t(`${NS}.descriptionCard`)}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {pending && <Steps button={pending.button} />}
        <p className="px-6 text-muted-foreground text-sm">
          {t(`${NS}.irreversible`)}
        </p>
        <AlertDialogFooter>
          <AlertDialogClose render={<Button variant="outline" size="sm" />}>
            {t("common:actions.cancel")}
          </AlertDialogClose>
          <Button size="sm" onClick={onConfirm}>
            {count != null ? t(`${NS}.run`, { count }) : t(`${NS}.runSingle`)}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function Steps({ button }: { button: AutomationButton }) {
  const sentence = useDescribeAutomation(button);
  return (
    <ul className="list-disc px-6 pl-10 text-sm">
      <li>{sentence}</li>
    </ul>
  );
}
