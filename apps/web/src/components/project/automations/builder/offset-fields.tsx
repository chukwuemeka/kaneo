import { useTranslation } from "react-i18next";
import { Input } from "@/components/ui/input";
import {
  formatOffset,
  type OffsetUnit,
  parseOffset,
} from "@/components/automation/model/relative-offset";
import { OptionPicker } from "@/components/automation/pickers/option-picker";

type OffsetFieldsProps = {
  offset: string;
  onChange: (offset: string) => void;
  units: OffsetUnit[];
  invalid?: boolean;
  describedBy?: string;
};

const NS = "settings:automations";
const UNIT_KEYS = { m: "minutes", h: "hours", d: "days", w: "weeks" } as const;

// "[2] [days] [before]": the amount, unit and direction of an offset.
export function OffsetFields({
  offset,
  onChange,
  units,
  invalid,
  describedBy,
}: OffsetFieldsProps) {
  const { t } = useTranslation();
  const parsed = parseOffset(offset) ?? {
    direction: "before" as const,
    amount: 1,
    unit: units[0] ?? "d",
  };

  return (
    <>
      <Input
        type="number"
        min={0}
        max={9999}
        size="sm"
        className="w-20"
        aria-label={t(`${NS}.builder.amount`)}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        value={String(parsed.amount)}
        onChange={(event) =>
          onChange(
            formatOffset({ ...parsed, amount: Number(event.target.value) }),
          )
        }
      />
      <OptionPicker
        label={t(`${NS}.builder.unit`)}
        options={units.map((unit) => ({
          value: unit,
          label: t(`${NS}.triggers.units.${UNIT_KEYS[unit]}`, {
            count: parsed.amount,
          }),
        }))}
        value={[parsed.unit]}
        onChange={([unit]) =>
          unit &&
          onChange(formatOffset({ ...parsed, unit: unit as OffsetUnit }))
        }
      />
      <OptionPicker
        label={t(`${NS}.builder.direction`)}
        options={(["before", "after"] as const).map((direction) => ({
          value: direction,
          label: t(`${NS}.triggers.${direction}`),
        }))}
        value={[parsed.direction]}
        onChange={([direction]) =>
          direction &&
          onChange(
            formatOffset({
              ...parsed,
              direction: direction as "before" | "after",
            }),
          )
        }
      />
    </>
  );
}
