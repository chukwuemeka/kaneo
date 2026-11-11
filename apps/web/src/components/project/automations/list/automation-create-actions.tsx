import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import type { AutomationKind } from "@/fetchers/automation/types";
import {
  type AutomationDraft,
  newDraft,
} from "@/components/automation/model/automation-draft";
import { TemplateMenu } from "./template-menu";

type AutomationCreateActionsProps = {
  kind: AutomationKind;
  onCreate: (draft: AutomationDraft) => void;
};

export const CREATE_KEYS = {
  event: "rule",
  manual_card: "cardButton",
  manual_board: "boardButton",
  due_relative: "dueDate",
} as const;

export function AutomationCreateActions({
  kind,
  onCreate,
}: AutomationCreateActionsProps) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        size="sm"
        data-automation-create
        onClick={() => onCreate(newDraft(kind))}
      >
        <Plus aria-hidden />
        {t(`settings:automations.create.${CREATE_KEYS[kind]}`)}
      </Button>
      <TemplateMenu kind={kind} onPick={onCreate} />
    </div>
  );
}
