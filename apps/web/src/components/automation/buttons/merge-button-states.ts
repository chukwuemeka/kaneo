import type {
  Automation,
  AutomationButtonState,
} from "@/fetchers/automation/types";

export type AutomationButton = Automation & { state: AutomationButtonState };

/**
 * Buttons in board order, each with whether the viewer can run it. Turned-off
 * buttons are hidden; the rest show why they can't run. A button the states
 * list doesn't mention is treated as not runnable.
 */
export function mergeButtonStates(
  buttons: readonly Automation[],
  states: readonly AutomationButtonState[],
): AutomationButton[] {
  const byId = new Map(states.map((state) => [state.automationId, state]));
  return buttons
    .filter((button) => button.enabled)
    .map((button) => ({
      ...button,
      state: byId.get(button.id) ?? {
        automationId: button.id,
        canRun: false,
        reason: "permission" as const,
        blockedActionIndex: null,
      },
    }))
    .filter((button) => button.state.reason !== "disabled")
    .sort((a, b) => a.position - b.position);
}
