import { useTranslation } from "react-i18next";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import type { AutomationKind } from "@/fetchers/automation/types";
import type { AutomationDraft } from "@/components/automation/model/automation-draft";
import { AutomationCreateActions } from "./automation-create-actions";

type AutomationEmptyStateProps = {
  kind: AutomationKind;
  canEdit: boolean;
  onCreate: (draft: AutomationDraft) => void;
};

const EMPTY_KEYS = {
  event: "rules",
  manual_card: "cardButtons",
  manual_board: "boardButtons",
  due_relative: "dueDate",
} as const;

export function AutomationEmptyState({
  kind,
  canEdit,
  onCreate,
}: AutomationEmptyStateProps) {
  const { t } = useTranslation();
  const key = EMPTY_KEYS[kind];
  return (
    <Empty className="py-8">
      <EmptyHeader>
        <EmptyTitle>{t(`settings:automations.empty.${key}Title`)}</EmptyTitle>
        <EmptyDescription>
          {t(`settings:automations.empty.${key}Description`)}
        </EmptyDescription>
      </EmptyHeader>
      {canEdit ? (
        <EmptyContent>
          <AutomationCreateActions kind={kind} onCreate={onCreate} />
        </EmptyContent>
      ) : null}
    </Empty>
  );
}
