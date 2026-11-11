import { Copy } from "lucide-react";
import { useState } from "react";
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
import { Input } from "@/components/ui/input";
import { useRotateWebhookSecret } from "@/hooks/mutations/automation/use-rotate-webhook-secret";
import { toast } from "@/lib/toast";

type WebhookSecretControlProps = {
  // Unsaved automations have no id and cannot hold a secret yet.
  automationId?: string;
};

const NS = "settings:automations.webhookSecret";

// call_webhook deliveries fail until a signing secret exists. The API
// returns the secret once, so it is shown here once and never stored.
export function WebhookSecretControl({
  automationId,
}: WebhookSecretControlProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [secret, setSecret] = useState<string | null>(null);
  const { mutateAsync: rotate, isPending } = useRotateWebhookSecret();

  if (!automationId) {
    return (
      <p className="text-muted-foreground text-xs">{t(`${NS}.saveFirst`)}</p>
    );
  }

  const create = async () => {
    try {
      const result = await rotate(automationId);
      setSecret(result.secret);
    } catch (error) {
      toast.error(errorMessage(error, t(`${NS}.error`)));
    }
  };

  const copy = async () => {
    if (!secret) return;
    try {
      await navigator.clipboard.writeText(secret);
      toast.success(t(`${NS}.copied`));
    } catch {
      // Clipboard access can be denied; the secret stays selectable.
      toast.error(t(`${NS}.copyFailed`));
    }
  };

  const close = (next: boolean) => {
    setOpen(next);
    if (!next) setSecret(null);
  };

  return (
    <div className="flex flex-col gap-1">
      <p className="text-muted-foreground text-xs">{t(`${NS}.description`)}</p>
      <div>
        <Button
          type="button"
          variant="outline"
          size="xs"
          onClick={() => setOpen(true)}
        >
          {t(`${NS}.rotate`)}
        </Button>
      </div>
      <AlertDialog open={open} onOpenChange={close}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {secret ? t(`${NS}.title`) : t(`${NS}.confirmTitle`)}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {secret ? t(`${NS}.shownOnce`) : t(`${NS}.confirmDescription`)}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {secret ? (
            <div className="flex items-center gap-2 px-6">
              <Input
                readOnly
                value={secret}
                aria-label={t(`${NS}.title`)}
                className="font-mono"
                onFocus={(event) => event.currentTarget.select()}
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={t(`${NS}.copy`)}
                onClick={copy}
              >
                <Copy aria-hidden />
              </Button>
            </div>
          ) : null}
          <AlertDialogFooter>
            {secret ? (
              <AlertDialogClose render={<Button size="sm" />}>
                {t(`${NS}.done`)}
              </AlertDialogClose>
            ) : (
              <>
                <AlertDialogClose
                  render={
                    <Button variant="outline" size="sm" disabled={isPending} />
                  }
                >
                  {t("common:actions.cancel")}
                </AlertDialogClose>
                <Button size="sm" loading={isPending} onClick={create}>
                  {t(`${NS}.confirm`)}
                </Button>
              </>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
