import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import type {
  AutomationTrigger,
  AutomationCondition,
} from "@/fetchers/automation/types";
import {
  type ConditionType,
  conditionTypesFor,
  defaultCondition,
} from "@/components/automation/model/catalog";
import { CONDITION_KEYS } from "@/components/automation/model/label-keys";
import { OptionPicker } from "@/components/automation/pickers/option-picker";
import { BuilderClause } from "./builder-clause";
import { ConditionValue } from "./condition-value";
import { FieldError } from "./field-error";
import { useListKeys } from "./use-list-keys";

type ConditionClauseProps = {
  trigger: AutomationTrigger;
  conditions: AutomationCondition[];
  onChange: (conditions: AutomationCondition[]) => void;
  errors: Record<string, string>;
  serverErrors: Record<string, string>;
};

const NS = "settings:automations";

// "If … and …": every condition must hold (no OR in v1).
export function ConditionClause({
  trigger,
  conditions,
  onChange,
  errors,
  serverErrors,
}: ConditionClauseProps) {
  const { t } = useTranslation();
  const listKeys = useListKeys(conditions.length);
  const typeOptions = conditionTypesFor(trigger).map((type) => ({
    value: type,
    label: t(CONDITION_KEYS[type]),
  }));

  const replace = (index: number, condition: AutomationCondition) =>
    onChange(conditions.map((item, i) => (i === index ? condition : item)));

  return (
    <BuilderClause heading={t(`${NS}.builder.if`)} headingId="automation-if">
      <ul className="flex flex-col gap-2">
        {conditions.map((condition, index) => {
          const path = `conditions.${index}`;
          const errorId = `automation-condition-${index}-error`;
          const hasError = !!(errors[path] || serverErrors[path]);
          return (
            <li key={listKeys.keys[index]} className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-1.5 text-sm">
                {index > 0 ? (
                  <span className="text-muted-foreground">
                    {t(`${NS}.builder.and`)}
                  </span>
                ) : null}
                <OptionPicker
                  label={t(`${NS}.builder.conditionType`)}
                  options={typeOptions}
                  value={[condition.type]}
                  onChange={([type]) =>
                    type &&
                    type !== condition.type &&
                    replace(index, defaultCondition(type as ConditionType))
                  }
                />
                <ConditionValue
                  condition={condition}
                  onChange={(next) => replace(index, next)}
                  invalid={hasError}
                  describedBy={hasError ? errorId : undefined}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  className="ms-auto"
                  aria-label={t(`${NS}.builder.removeCondition`)}
                  onClick={() => {
                    listKeys.remove(index);
                    onChange(conditions.filter((_, i) => i !== index));
                  }}
                >
                  <X aria-hidden />
                </Button>
              </div>
              <FieldError
                id={errorId}
                error={errors[path]}
                serverMessage={serverErrors[path]}
              />
            </li>
          );
        })}
      </ul>
      <div>
        <OptionPicker
          label={t(`${NS}.builder.addCondition`)}
          placeholder={t(`${NS}.builder.addCondition`)}
          options={typeOptions}
          value={[]}
          onChange={([type]) =>
            type &&
            onChange([...conditions, defaultCondition(type as ConditionType)])
          }
          className="border-dashed"
        />
      </div>
    </BuilderClause>
  );
}
