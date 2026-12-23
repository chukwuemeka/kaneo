import { useId, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "@/components/ui/menu";
import { Textarea } from "@/components/ui/textarea";

const VARIABLES = [
  { token: "{{task.title}}", key: "taskTitle" },
  { token: "{{task.number}}", key: "taskNumber" },
  { token: "{{task.key}}", key: "taskKey" },
  { token: "{{task.url}}", key: "taskUrl" },
  { token: "{{task.status}}", key: "taskStatus" },
  { token: "{{task.assignee}}", key: "taskAssignee" },
  { token: "{{task.priority}}", key: "taskPriority" },
  { token: "{{task.dueDate}}", key: "taskDueDate" },
  { token: "{{actor.name}}", key: "actorName" },
] as const;

type TemplateFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  describedBy?: string;
  rows?: number;
};

// Text with {{…}} placeholders; "Insert" adds one at the cursor.
export function TemplateField({
  label,
  value,
  onChange,
  invalid,
  describedBy,
  rows = 2,
}: TemplateFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const ref = useRef<HTMLTextAreaElement>(null);

  const insert = (token: string) => {
    const field = ref.current;
    const start = field?.selectionStart ?? value.length;
    const end = field?.selectionEnd ?? value.length;
    onChange(`${value.slice(0, start)}${token}${value.slice(end)}`);
    requestAnimationFrame(() => {
      field?.focus();
      field?.setSelectionRange(start + token.length, start + token.length);
    });
  };

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-muted-foreground text-xs">
          {label}
        </label>
        <Menu>
          <MenuTrigger
            render={<Button type="button" variant="ghost" size="xs" />}
          >
            {t("settings:automations.builder.insertVariable")}
          </MenuTrigger>
          <MenuPopup align="end">
            {VARIABLES.map((variable) => (
              <MenuItem
                key={variable.token}
                onClick={() => insert(variable.token)}
              >
                {t(`settings:automations.variables.${variable.key}`)}
              </MenuItem>
            ))}
          </MenuPopup>
        </Menu>
      </div>
      <Textarea
        id={id}
        ref={ref}
        rows={rows}
        value={value}
        maxLength={5000}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}
