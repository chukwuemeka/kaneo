import { type KeyboardEvent, useState } from "react";
import { Input } from "@/components/ui/input";

type InlineTitleInputProps = {
  initialValue?: string;
  placeholder: string;
  ariaLabel: string;
  maxLength: number;
  // Keeps the input open and cleared after a save, for adding several in a row.
  keepOpen?: boolean;
  onSave: (title: string) => void;
  onCancel: () => void;
};

export function InlineTitleInput({
  initialValue = "",
  placeholder,
  ariaLabel,
  maxLength,
  keepOpen,
  onSave,
  onCancel,
}: InlineTitleInputProps) {
  const [value, setValue] = useState(initialValue);

  const save = () => {
    const title = value.trim();
    if (!title || title === initialValue) {
      onCancel();
      return;
    }
    onSave(title);
    if (keepOpen) setValue("");
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      save();
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onCancel();
    }
  };

  return (
    <Input
      autoFocus
      value={value}
      maxLength={maxLength}
      placeholder={placeholder}
      aria-label={ariaLabel}
      onChange={(event) => setValue(event.target.value)}
      onKeyDown={onKeyDown}
      onBlur={() => (value.trim() ? save() : onCancel())}
    />
  );
}
