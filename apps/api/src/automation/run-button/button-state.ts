import type { AutomationAction } from "../definition/actions";
import { firstDeniedAction } from "../run/denied-action";
import type { PermissionCheck } from "../run/member-permissions";

export type ButtonDisabledReason = "disabled" | "unsupported" | "permission";

export type ButtonState = {
  automationId: string;
  canRun: boolean;
  reason: ButtonDisabledReason | null;
  // Index of the step that blocks the run, when one does.
  blockedActionIndex: number | null;
};

/**
 * Whether the member may click a button. Uses the runner's own check, which
 * counts an unsupported action as denied, so a button the runner would refuse
 * is never shown as enabled.
 */
export function buttonState(
  automation: {
    id: string;
    enabled: boolean;
    actions: readonly AutomationAction[];
  },
  can: PermissionCheck,
  isSupported: (action: AutomationAction) => boolean,
): ButtonState {
  if (!automation.enabled)
    return {
      automationId: automation.id,
      canRun: false,
      reason: "disabled",
      blockedActionIndex: null,
    };
  const denied = firstDeniedAction(automation.actions, can);
  if (denied === -1)
    return {
      automationId: automation.id,
      canRun: true,
      reason: null,
      blockedActionIndex: null,
    };
  const action = automation.actions[denied];
  return {
    automationId: automation.id,
    canRun: false,
    reason: action && !isSupported(action) ? "unsupported" : "permission",
    blockedActionIndex: denied,
  };
}
