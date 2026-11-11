import { useTranslation } from "react-i18next";
import type { AutomationTrigger } from "@/fetchers/automation/types";
import { BuilderClause } from "./builder-clause";
import { EventTriggerFields } from "./event-trigger-fields";
import { FieldError } from "./field-error";
import { OffsetFields } from "./offset-fields";

type TriggerClauseProps = {
  trigger: AutomationTrigger;
  onChange: (trigger: AutomationTrigger) => void;
  error?: string;
};

const NS = "settings:automations";

// The "When" line. Buttons have none: their label sits in the name field and
// board buttons run on the board's current filter.
export function TriggerClause({
  trigger,
  onChange,
  error,
}: TriggerClauseProps) {
  const { t } = useTranslation();
  const errorId = "automation-trigger-error";

  if (trigger.kind === "manual_card") return null;
  if (trigger.kind === "manual_board") {
    return (
      <p className="text-muted-foreground text-xs">
        {t(`${NS}.builder.runsOnHint`)}
      </p>
    );
  }

  return (
    <BuilderClause
      heading={t(`${NS}.builder.when`)}
      headingId="automation-when"
    >
      {trigger.kind === "event" ? (
        <EventTriggerFields
          trigger={trigger}
          onChange={onChange}
          invalid={!!error}
          describedBy={error ? errorId : undefined}
        />
      ) : (
        <div className="flex flex-wrap items-center gap-1.5 text-sm">
          <OffsetFields
            offset={trigger.offset}
            units={["m", "h", "d", "w"]}
            invalid={!!error}
            describedBy={error ? errorId : undefined}
            onChange={(offset) => onChange({ ...trigger, offset })}
          />
          <span>{t(`${NS}.triggers.dueDate`)}</span>
        </div>
      )}
      <FieldError id={errorId} error={error} />
    </BuilderClause>
  );
}
