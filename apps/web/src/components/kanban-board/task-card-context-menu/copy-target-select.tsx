import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type CopyTargetSelectProps = {
  label: string;
  value: string;
  items: { value: string; label: string }[];
  onValueChange: (value: string) => void;
};

export function CopyTargetSelect({
  label,
  value,
  items,
  onValueChange,
}: CopyTargetSelectProps) {
  const selected = items.find((item) => item.value === value);

  return (
    <div className="space-y-1.5">
      <span className="text-sm font-medium">{label}</span>
      <Select
        items={items}
        value={value}
        onValueChange={(next) => {
          if (typeof next === "string") onValueChange(next);
        }}
      >
        <SelectTrigger aria-label={label} className="w-full">
          <SelectValue>{selected?.label}</SelectValue>
        </SelectTrigger>
        <SelectPopup>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectPopup>
      </Select>
    </div>
  );
}
