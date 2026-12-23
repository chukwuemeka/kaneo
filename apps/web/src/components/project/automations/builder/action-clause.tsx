import { useTranslation } from "react-i18next";
import type {
  AutomationTrigger,
  AutomationAction,
  AutomationKind,
} from "@/fetchers/automation/types";
import {
  type ActionType,
  actionTypesFor,
  canAddActionAfter,
  defaultAction,
} from "@/components/automation/model/catalog";
import { ACTION_KEYS } from "@/components/automation/model/label-keys";
import { moveItem } from "@/components/automation/model/move-item";
import { OptionPicker } from "@/components/automation/pickers/option-picker";
import { ActionStep } from "./action-step";
import { BuilderClause } from "./builder-clause";
import { FieldError } from "./field-error";
import { useListKeys } from "./use-list-keys";

type ActionClauseProps = {
  automationId?: string;
  kind: AutomationKind;
  trigger: AutomationTrigger;
  actions: AutomationAction[];
  onChange: (actions: AutomationAction[]) => void;
  errors: Record<string, string>;
  serverErrors: Record<string, string>;
};

const NS = "settings:automations.builder";

// "Then 1 … 2 …": steps run in order and the first failure stops the run.
export function ActionClause({
  automationId,
  kind,
  trigger,
  actions,
  onChange,
  errors,
  serverErrors,
}: ActionClauseProps) {
  const { t } = useTranslation();
  const listKeys = useListKeys(actions.length);
  const typeOptions = actionTypesFor(trigger).map((type) => ({
    value: type,
    label: t(ACTION_KEYS[type]),
  }));

  return (
    <BuilderClause heading={t(`${NS}.then`)} headingId="automation-then">
      {actions.length ? (
        <ol className="flex flex-col gap-3">
          {actions.map((action, index) => (
            <ActionStep
              key={listKeys.keys[index]}
              automationId={automationId}
              kind={kind}
              commentTrigger={
                trigger.kind === "event" && trigger.event === "comment.created"
              }
              index={index}
              count={actions.length}
              action={action}
              typeOptions={typeOptions}
              error={errors[`actions.${index}`]}
              serverError={serverErrors[`actions.${index}`]}
              onChange={(next) =>
                onChange(actions.map((item, i) => (i === index ? next : item)))
              }
              onMove={(to) => {
                listKeys.move(index, to);
                onChange(moveItem(actions, index, to));
              }}
              onRemove={() => {
                listKeys.remove(index);
                onChange(actions.filter((_, i) => i !== index));
              }}
            />
          ))}
        </ol>
      ) : null}
      {canAddActionAfter(actions) ? (
        <div>
          <OptionPicker
            label={t(`${NS}.addAction`)}
            placeholder={t(`${NS}.addAction`)}
            options={typeOptions}
            value={[]}
            invalid={!!errors.actions}
            describedBy={
              errors.actions ? "automation-actions-error" : undefined
            }
            onChange={([type]) =>
              type && onChange([...actions, defaultAction(type as ActionType)])
            }
            className="border-dashed"
          />
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">{t(`${NS}.moveIsLast`)}</p>
      )}
      <FieldError id="automation-actions-error" error={errors.actions} />
    </BuilderClause>
  );
}
