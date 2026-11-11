import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import useGetConfig from "@/hooks/queries/config/use-get-config";
import type { AutomationAction } from "@/fetchers/automation/types";
import { TemplateField } from "./template-field";
import { WebhookSecretControl } from "./webhook-secret-control";

type ActionDetailFieldsProps = {
  automationId?: string;
  action: AutomationAction;
  onChange: (action: AutomationAction) => void;
  invalid?: boolean;
  describedBy?: string;
};

const NS = "settings:automations.fields";

// Longer inputs that sit below the step's line: message templates, the
// webhook URL and its signing secret.
export function ActionDetailFields({
  automationId,
  action,
  onChange,
  invalid,
  describedBy,
}: ActionDetailFieldsProps) {
  const { t } = useTranslation();
  const id = useId();
  const { data: config } = useGetConfig();
  const slot = { invalid, describedBy };

  switch (action.type) {
    case "add_comment":
      return (
        <TemplateField
          label={t(`${NS}.comment`)}
          value={action.template}
          onChange={(template) => onChange({ ...action, template })}
          {...slot}
        />
      );
    case "create_subtask":
    case "create_linked_task":
      return (
        <TemplateField
          label={t(`${NS}.title`)}
          rows={1}
          value={action.titleTemplate}
          onChange={(titleTemplate) => onChange({ ...action, titleTemplate })}
          {...slot}
        />
      );
    case "notify_members":
    case "post_to_channel":
      return (
        <TemplateField
          label={t(`${NS}.message`)}
          value={action.messageTemplate}
          onChange={(messageTemplate) =>
            onChange({ ...action, messageTemplate })
          }
          {...slot}
        />
      );
    case "send_email":
      return (
        <>
          <TemplateField
            label={t(`${NS}.subject`)}
            rows={1}
            value={action.subjectTemplate}
            onChange={(subjectTemplate) =>
              onChange({ ...action, subjectTemplate })
            }
            {...slot}
          />
          <TemplateField
            label={t(`${NS}.body`)}
            rows={3}
            value={action.bodyTemplate}
            onChange={(bodyTemplate) => onChange({ ...action, bodyTemplate })}
            {...slot}
          />
          {config && !config.hasSmtp ? (
            <p className="text-muted-foreground text-xs">
              {t("settings:automations.actions.smtpMissing")}
            </p>
          ) : null}
        </>
      );
    case "log_time":
      return (
        <div className="flex flex-col gap-1">
          <label htmlFor={id} className="text-muted-foreground text-xs">
            {t(`${NS}.note`)}
          </label>
          <Textarea
            id={id}
            rows={1}
            maxLength={1000}
            value={action.description ?? ""}
            onChange={(event) =>
              onChange({
                ...action,
                description: event.target.value || undefined,
              })
            }
          />
        </div>
      );
    case "call_webhook":
      return (
        <>
          <div className="flex flex-col gap-1">
            <label htmlFor={id} className="text-muted-foreground text-xs">
              {t(`${NS}.url`)}
            </label>
            <Input
              id={id}
              type="url"
              inputMode="url"
              maxLength={2048}
              placeholder="https://"
              aria-invalid={invalid || undefined}
              aria-describedby={describedBy}
              value={action.url}
              onChange={(event) =>
                onChange({ ...action, url: event.target.value.trim() })
              }
            />
          </div>
          <WebhookSecretControl automationId={automationId} />
        </>
      );
    default:
      return null;
  }
}
