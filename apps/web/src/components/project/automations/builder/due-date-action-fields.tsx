import { useTranslation } from "react-i18next";
import { DatePickerMenu } from "@/components/common/date-picker/date-picker-menu";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { AutomationAction } from "@/fetchers/automation/types";
import { OptionPicker } from "@/components/automation/pickers/option-picker";
import { OffsetFields } from "./offset-fields";

type SetDueDateAction = Extract<AutomationAction, { type: "set_due_date" }>;

type DueDateActionFieldsProps = {
  action: SetDueDateAction;
  onChange: (action: SetDueDateAction) => void;
  invalid?: boolean;
  describedBy?: string;
};

const NS = "settings:automations";

// A fixed date (the shared date picker) or a whole-day offset.
export function DueDateActionFields({
  action,
  onChange,
  invalid,
  describedBy,
}: DueDateActionFieldsProps) {
  const { t, i18n } = useTranslation();
  const { due } = action;

  return (
    <>
      <OptionPicker
        label={t(`${NS}.fields.dueMode`)}
        options={(["relative", "absolute"] as const).map((mode) => ({
          value: mode,
          label: t(`${NS}.actions.dueModes.${mode}`),
        }))}
        value={[due.mode]}
        onChange={([mode]) =>
          mode !== due.mode &&
          onChange({
            ...action,
            due:
              mode === "absolute"
                ? { mode: "absolute", date: "" }
                : { mode: "relative", offset: "+1d", from: "now" },
          })
        }
      />
      {due.mode === "absolute" ? (
        <Popover>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="xs"
              aria-label={t(`${NS}.fields.date`)}
              aria-invalid={invalid || undefined}
              aria-describedby={describedBy}
            >
              {due.date
                ? new Date(due.date).toLocaleDateString(i18n.language)
                : t(`${NS}.builder.pick`)}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-64 p-0" align="start">
            <DatePickerMenu
              label={t(`${NS}.fields.date`)}
              placeholder={t(`${NS}.builder.search`)}
              clearLabel={t("common:actions.clearAll")}
              canClear={false}
              value={due.date ? new Date(due.date) : null}
              onChange={(date) =>
                onChange({
                  ...action,
                  due: { mode: "absolute", date: date?.toISOString() ?? "" },
                })
              }
            />
          </PopoverContent>
        </Popover>
      ) : (
        <>
          <OffsetFields
            offset={due.offset}
            units={["d", "w"]}
            invalid={invalid}
            describedBy={describedBy}
            onChange={(offset) =>
              onChange({ ...action, due: { ...due, offset } })
            }
          />
          <OptionPicker
            label={t(`${NS}.fields.dueMode`)}
            options={(["now", "due_date"] as const).map((from) => ({
              value: from,
              label: t(
                `${NS}.actions.dueFrom.${from === "now" ? "now" : "dueDate"}`,
              ),
            }))}
            value={[due.from ?? "now"]}
            onChange={([from]) =>
              from &&
              onChange({
                ...action,
                due: { ...due, from: from as "now" | "due_date" },
              })
            }
          />
        </>
      )}
    </>
  );
}
