// Depth 3 covers real chains such as move → label → notify.
export const MAX_AUTOMATION_DEPTH = 3;

/**
 * Why a run must stop before acting, given the automations that led to it,
 * or null when it may run. A rule already in the chain would loop forever.
 */
export function loopStopReason(
  chain: readonly string[],
  automationId: string,
): string | null {
  if (chain.includes(automationId))
    return "This automation is already running in this chain";
  if (chain.length >= MAX_AUTOMATION_DEPTH)
    return `Automations can chain at most ${MAX_AUTOMATION_DEPTH} deep`;
  return null;
}
