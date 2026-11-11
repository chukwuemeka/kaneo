import { useMutation } from "@tanstack/react-query";
import rotateWebhookSecret from "@/fetchers/automation/rotate-webhook-secret";

export function useRotateWebhookSecret() {
  return useMutation({ mutationFn: (id: string) => rotateWebhookSecret(id) });
}
