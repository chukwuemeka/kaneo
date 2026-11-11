import type { AutomationButton } from "./merge-button-states";

// Test fixture for a button with the viewer's run state.
export function makeButton(
  patch: Partial<AutomationButton> & { id: string; name: string },
): AutomationButton {
  return {
    projectId: "p1",
    kind: "manual_card",
    enabled: true,
    position: 0,
    trigger: { kind: "manual_card" },
    conditions: [],
    actions: [{ type: "set_priority", priority: "high" }],
    state: {
      automationId: patch.id,
      canRun: true,
      reason: null,
      blockedActionIndex: null,
    },
    ...patch,
  } as AutomationButton;
}
