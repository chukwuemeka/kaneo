import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  SheetClose,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetPanel,
  SheetTitle,
} from "@/components/ui/sheet";
import { useSaveAutomation } from "@/hooks/mutations/automation/use-save-automation";
import { toast } from "@/lib/toast";
import {
  type AutomationDraft,
  isButtonKind,
  toSaveInput,
} from "../model/automation-draft";
import { validateDraft } from "../model/validate-draft";
import { useDescribeAutomation } from "../references/use-describe-automation";
import { ActionClause } from "./action-clause";
import { ConditionClause } from "./condition-clause";
import { FieldError } from "./field-error";
import { type ServerIssues, toServerIssues } from "./server-issues";
import { TriggerClause } from "./trigger-clause";

type AutomationBuilderFormProps = {
  projectId: string;
  initial: AutomationDraft;
  onDone: () => void;
};

const NS = "settings:automations";
const TITLE_KEYS = {
  event: "event",
  manual_card: "manualCard",
  manual_board: "manualBoard",
  due_relative: "dueRelative",
} as const;
const noIssues: ServerIssues = { fields: {}, general: null };

// The sentence builder: "When … if … then …", with a live preview.
export function AutomationBuilderForm({
  projectId,
  initial,
  onDone,
}: AutomationBuilderFormProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(initial);
  const [server, setServer] = useState<ServerIssues>(noIssues);
  const describe = useDescribeAutomation();
  const { mutateAsync: save, isPending } = useSaveAutomation(projectId);

  const kind = draft.trigger.kind;
  const isButton = isButtonKind(kind);
  const sentence = describe(draft);
  const errors = validateDraft(draft);
  const valid = Object.keys(errors).length === 0;

  const update = (patch: Partial<AutomationDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setServer(noIssues);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!valid || isPending) return;
    try {
      await save({ id: draft.id, data: toSaveInput(draft, sentence) });
      toast.success(t(`${NS}.toast.saved`));
      onDone();
    } catch (error) {
      setServer(toServerIssues(error, t(`${NS}.toast.error`)));
    }
  };

  const nameError = errors.name;
  const nameServerError = server.fields.name;

  return (
    <form className="flex min-h-0 flex-1 flex-col" onSubmit={submit} noValidate>
      <SheetHeader>
        <SheetTitle>
          {draft.id
            ? t(`${NS}.builder.editTitle`)
            : t(`${NS}.builder.newTitle.${TITLE_KEYS[kind]}`)}
        </SheetTitle>
        <SheetDescription>{t(`${NS}.builder.description`)}</SheetDescription>
      </SheetHeader>
      <SheetPanel className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <label htmlFor="automation-name" className="font-medium text-sm">
            {isButton
              ? t(`${NS}.builder.buttonLabel`)
              : t(`${NS}.builder.name`)}
          </label>
          <Input
            id="automation-name"
            value={draft.name}
            maxLength={200}
            placeholder={
              isButton ? undefined : t(`${NS}.builder.namePlaceholder`)
            }
            aria-invalid={!!(nameError || nameServerError) || undefined}
            aria-describedby={
              nameError || nameServerError ? "automation-name-error" : undefined
            }
            onChange={(event) => update({ name: event.target.value })}
          />
          <FieldError
            id="automation-name-error"
            error={nameError}
            serverMessage={nameServerError}
          />
        </div>
        <TriggerClause
          trigger={draft.trigger}
          error={errors.trigger}
          onChange={(trigger) => update({ trigger })}
        />
        <ConditionClause
          kind={kind}
          conditions={draft.conditions}
          errors={errors}
          serverErrors={server.fields}
          onChange={(conditions) => update({ conditions })}
        />
        <ActionClause
          automationId={draft.id}
          kind={kind}
          actions={draft.actions}
          errors={errors}
          serverErrors={server.fields}
          onChange={(actions) => update({ actions })}
        />
        <div className="rounded-lg bg-muted/60 p-3 text-sm">
          <p className="font-medium text-muted-foreground text-xs">
            {t(`${NS}.builder.preview`)}
          </p>
          <p aria-live="polite">{sentence}</p>
        </div>
        {server.general ? (
          <p role="alert" className="text-destructive-foreground text-sm">
            {server.general}
          </p>
        ) : null}
      </SheetPanel>
      <SheetFooter>
        <SheetClose render={<Button variant="outline" disabled={isPending} />}>
          {t(`${NS}.builder.cancel`)}
        </SheetClose>
        <Button type="submit" disabled={!valid} loading={isPending}>
          {t(`${NS}.builder.save`)}
        </Button>
      </SheetFooter>
    </form>
  );
}
