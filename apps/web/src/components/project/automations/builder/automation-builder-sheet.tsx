import { Sheet, SheetContent } from "@/components/ui/sheet";
import type { AutomationDraft } from "@/components/automation/model/automation-draft";
import { AutomationBuilderForm } from "./automation-builder-form";

type AutomationBuilderSheetProps = {
  projectId: string;
  // The draft to edit; null closes the sheet.
  draft: AutomationDraft | null;
  // Changes whenever a new draft opens, so the form starts fresh.
  draftKey: string;
  onClose: () => void;
};

export function AutomationBuilderSheet({
  projectId,
  draft,
  draftKey,
  onClose,
}: AutomationBuilderSheetProps) {
  return (
    <Sheet open={!!draft} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="w-full gap-0 sm:max-w-xl">
        {draft ? (
          <AutomationBuilderForm
            key={draftKey}
            projectId={projectId}
            initial={draft}
            onDone={onClose}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
