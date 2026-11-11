import { useQuery } from "@tanstack/react-query";
import { mergeButtonStates } from "@/components/automation/buttons/merge-button-states";
import getButtonStates from "@/fetchers/automation/get-button-states";
import getButtons from "@/fetchers/automation/get-buttons";
import type { ButtonKind } from "@/fetchers/automation/types";
import { automationKeys } from "./automation-query-keys";

// A project's card or board buttons with the viewer's run state. Callers
// pass `enabled` so boards only load buttons when someone asks for them.
export function useAutomationButtons(
  projectId: string,
  kind: ButtonKind,
  { enabled = true }: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: automationKeys.buttons(projectId, kind),
    queryFn: async () => {
      const [buttons, states] = await Promise.all([
        getButtons(projectId, kind),
        getButtonStates(projectId),
      ]);
      return mergeButtonStates(buttons, states);
    },
    enabled: enabled && !!projectId,
    staleTime: 30_000,
  });
}
