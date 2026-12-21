import { useTranslation } from "react-i18next";
import type { AutomationTrigger } from "@/fetchers/automation/types";
import {
  INTEGRATION_EVENTS,
  TRIGGER_EVENTS,
  type TriggerEvent,
} from "@/components/automation/model/catalog";
import { TRIGGER_KEYS } from "@/components/automation/model/label-keys";
import { ColumnPicker } from "@/components/automation/pickers/column-picker";
import { OptionPicker } from "@/components/automation/pickers/option-picker";
import { ProjectPicker } from "@/components/automation/pickers/project-picker";
import { useReferenceProviders } from "@/components/automation/references/use-reference-providers";

type EventTrigger = Extract<AutomationTrigger, { kind: "event" }>;

type EventTriggerFieldsProps = {
  trigger: EventTrigger;
  onChange: (trigger: AutomationTrigger) => void;
  invalid?: boolean;
  describedBy?: string;
};

const NS = "settings:automations";
const DIRECTIONS = ["arrived", "left"] as const;

function triggerFor(event: TriggerEvent, providers: string[]): EventTrigger {
  if (event === "integration") {
    return {
      kind: "event",
      event: "integration",
      integrationType: providers[0] ?? "",
      eventType: "pr_merged",
    };
  }
  if (event === "task.project_changed")
    return { kind: "event", event, direction: "arrived" };
  if (event === "task.moved") return { kind: "event", event };
  return { kind: "event", event };
}

export function EventTriggerFields({
  trigger,
  onChange,
  invalid,
  describedBy,
}: EventTriggerFieldsProps) {
  const { t } = useTranslation();
  const { items: providers } = useReferenceProviders();
  // Repository events need a connected repository, but a migrated rule keeps
  // showing its provider after a disconnect.
  const providerOptions =
    trigger.event === "integration" &&
    trigger.integrationType &&
    !providers.includes(trigger.integrationType)
      ? [...providers, trigger.integrationType]
      : providers;
  const events = TRIGGER_EVENTS.filter(
    (event) => event !== "integration" || providerOptions.length > 0,
  );

  return (
    <div className="flex flex-wrap items-center gap-1.5 text-sm">
      <OptionPicker
        label={t(`${NS}.builder.triggerType`)}
        options={events.map((event) => ({
          value: event,
          label: t(TRIGGER_KEYS[event]),
        }))}
        value={[trigger.event]}
        onChange={([event]) =>
          event && onChange(triggerFor(event as TriggerEvent, providers))
        }
      />
      {trigger.event === "task.moved" ? (
        <>
          <span>{t(`${NS}.triggers.movedTo`)}</span>
          <ColumnPicker
            label={t(`${NS}.triggers.movedTo`)}
            emptyOption={t(`${NS}.builder.anyColumn`)}
            value={[trigger.toColumnId ?? ""]}
            onChange={([id]) =>
              onChange({ ...trigger, toColumnId: id || undefined })
            }
          />
          <span>{t(`${NS}.triggers.movedFrom`)}</span>
          <ColumnPicker
            label={t(`${NS}.triggers.movedFrom`)}
            emptyOption={t(`${NS}.builder.anyColumn`)}
            value={[trigger.fromColumnId ?? ""]}
            onChange={([id]) =>
              onChange({ ...trigger, fromColumnId: id || undefined })
            }
          />
        </>
      ) : null}
      {trigger.event === "task.project_changed" ? (
        <>
          <OptionPicker
            label={t(`${NS}.builder.moveDirection`)}
            options={DIRECTIONS.map((direction) => ({
              value: direction,
              label: t(`${NS}.triggers.directions.${direction}`),
            }))}
            value={[trigger.direction]}
            onChange={([direction]) =>
              direction &&
              onChange({
                ...trigger,
                direction: direction as (typeof DIRECTIONS)[number],
              })
            }
          />
          <ProjectPicker
            emptyOption={t(`${NS}.builder.anyProject`)}
            value={[trigger.otherProjectId ?? ""]}
            onChange={([id]) =>
              onChange({ ...trigger, otherProjectId: id || undefined })
            }
          />
        </>
      ) : null}
      {trigger.event === "integration" ? (
        <>
          <OptionPicker
            label={t(`${NS}.builder.event`)}
            options={(trigger.integrationType === "tangled"
              ? INTEGRATION_EVENTS.filter((event) => event === "branch_push")
              : INTEGRATION_EVENTS
            ).map((event) => ({
              value: event,
              label: t(`${NS}.triggers.integrationEvents.${event}`),
            }))}
            value={[trigger.eventType]}
            invalid={invalid && !trigger.eventType}
            describedBy={describedBy}
            onChange={([eventType]) =>
              eventType && onChange({ ...trigger, eventType })
            }
          />
          <OptionPicker
            label={t(`${NS}.builder.provider`)}
            options={providerOptions.map((provider) => ({
              value: provider,
              label: t(`${NS}.triggers.providers.${provider}`, {
                defaultValue: provider,
              }),
            }))}
            value={[trigger.integrationType]}
            invalid={invalid && !trigger.integrationType}
            describedBy={describedBy}
            onChange={([integrationType]) =>
              integrationType && onChange({ ...trigger, integrationType })
            }
          />
        </>
      ) : null}
    </div>
  );
}
