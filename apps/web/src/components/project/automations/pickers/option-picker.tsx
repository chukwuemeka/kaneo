import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { OptionMenu } from "@/components/common/option-menu/option-menu";
import type { OptionMenuItem } from "@/components/common/option-menu/option-menu-item";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/cn";

export type OptionPickerProps = {
  // Accessible name of the value, e.g. "Column".
  label: string;
  options: OptionMenuItem[];
  value: string[];
  onChange: (value: string[]) => void;
  multiple?: boolean;
  placeholder?: string;
  invalid?: boolean;
  describedBy?: string;
  disabled?: boolean;
  className?: string;
};

// A sentence slot: a compact button showing the current value that opens
// the shared searchable option menu. Multiple mode toggles and stays open.
export function OptionPicker({
  label,
  options,
  value,
  onChange,
  multiple = false,
  placeholder,
  invalid = false,
  describedBy,
  disabled = false,
  className,
}: OptionPickerProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const selected = options.filter((option) => value.includes(option.value));
  const display =
    selected.map((option) => option.label).join(", ") ||
    placeholder ||
    t("settings:automations.builder.pick");

  const select = (next: string) => {
    if (!multiple) {
      onChange([next]);
      setOpen(false);
      return;
    }
    onChange(
      value.includes(next)
        ? value.filter((item) => item !== next)
        : [...value, next],
    );
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="xs"
          disabled={disabled}
          aria-label={selected.length ? `${label}: ${display}` : label}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className={cn(
            "max-w-64 font-normal",
            selected.length === 0 && "text-muted-foreground",
            invalid && "border-destructive/60",
            className,
          )}
        >
          {selected.length === 1 ? selected[0]?.icon : null}
          <span className="truncate">{display}</span>
          <ChevronDown aria-hidden className="opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-0" align="start">
        <OptionMenu
          label={label}
          placeholder={t("settings:automations.builder.search")}
          options={options.map((option) => ({
            ...option,
            selected: value.includes(option.value),
          }))}
          onSelect={select}
        />
      </PopoverContent>
    </Popover>
  );
}
