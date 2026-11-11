import { useQuery } from "@tanstack/react-query";

import { api } from "@/lib/api/endpoints";
import type { AutomationButton, AutomationButtonState } from "@/lib/api/types";

export type CardButton = AutomationButton & { state: AutomationButtonState };

/** The project's card buttons, in board order, with whether the viewer can run each. */
export function useCardButtons(projectId: string | undefined) {
  return useQuery({
    queryKey: ["cardButtons", projectId],
    enabled: !!projectId,
    queryFn: async (): Promise<CardButton[]> => {
      const id = projectId as string;
      const [buttons, states] = await Promise.all([
        api.cardButtons(id),
        api.buttonStates(id),
      ]);
      const byId = new Map(states.map((s) => [s.automationId, s]));
      return (
        buttons
          .filter((b) => b.kind === "manual_card" && b.enabled)
          .sort((a, b) => a.position - b.position)
          .map((b) => ({
            ...b,
            state: byId.get(b.id) ?? {
              automationId: b.id,
              canRun: false,
              reason: "permission",
              blockedActionIndex: null,
            },
          }))
          // Turned-off buttons are hidden; the others show why they can't run.
          .filter((b) => b.state.reason !== "disabled")
      );
    },
  });
}
