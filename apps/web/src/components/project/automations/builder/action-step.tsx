import { ArrowDown, ArrowUp, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import type {
  AutomationAction,
  AutomationKind,
} from "@/fetchers/automation/types";
import type { OptionMenuItem } from "@/components/common/option-menu/option-menu-item";
import {
  type ActionType,
  defaultAction,
} from "@/components/automation/model/catalog";
import { OptionPicker } from "@/components/automation/pickers/option-picker";
import { ActionDetailFields } from "./action-detail-fields";
import { ActionInlineValue } from "./action-inline-value";
import { FieldError } from "./field-error";

type ActionStepProps = {
  automationId?: string;
  kind: AutomationKind;
  commentTrigger?: boolean;
  index: number;
  count: number;
  action: AutomationAction;
  typeOptions: OptionMenuItem[];
  error?: string;
  serverError?: string;
  onChange: (action: AutomationAction) => void;
  onMove: (to: number) => void;
  onRemove: () => void;
};

const NS = "settings:automations.builder";

// One numbered step: verb, value, and buttons to reorder or remove it.
// Reordering uses buttons rather than drag so it works from the keyboard.
export function ActionStep({
  automationId,
  kind,
  commentTrigger,
  index,
  count,
  action,
  typeOptions,
  error,
  serverError,
  onChange,
  onMove,
  onRemove,
}: ActionStepProps) {
  const { t } = useTranslation();
  const errorId = `automation-action-${index}-error`;
  const invalid = !!(error || serverError);
  const slot = { invalid, describedBy: invalid ? errorId : undefined };

  return (
    <li
      className="flex flex-col gap-1.5"
      aria-label={t(`${NS}.step`, { number: index + 1 })}
    >
      <div className="flex flex-wrap items-center gap-1.5 text-sm">
        <span
          aria-hidden
          className="w-4 text-end text-muted-foreground text-xs tabular-nums"
        >
          {index + 1}
        </span>
        <OptionPicker
          label={t(`${NS}.actionType`)}
          options={typeOptions}
          value={[action.type]}
          onChange={([type]) =>
            type &&
            type !== action.type &&
            onChange(defaultAction(type as ActionType))
          }
        />
        <ActionInlineValue
          kind={kind}
          commentTrigger={commentTrigger}
          action={action}
          onChange={onChange}
          {...slot}
        />
        <span className="ms-auto flex items-center">
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={t(`${NS}.moveActionUp`)}
            disabled={index === 0}
            onClick={() => onMove(index - 1)}
          >
            <ArrowUp aria-hidden />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={t(`${NS}.moveActionDown`)}
            disabled={index === count - 1}
            onClick={() => onMove(index + 1)}
          >
            <ArrowDown aria-hidden />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={t(`${NS}.removeAction`)}
            onClick={onRemove}
          >
            <X aria-hidden />
          </Button>
        </span>
      </div>
      <div className="flex flex-col gap-2 ps-5.5">
        <ActionDetailFields
          automationId={automationId}
          action={action}
          onChange={onChange}
          {...slot}
        />
        <FieldError id={errorId} error={error} serverMessage={serverError} />
      </div>
    </li>
  );
}
