import { useMutation, useQueryClient } from "@tanstack/react-query";
import createAutomation from "@/fetchers/automation/create-automation";
import type { SaveAutomationInput } from "@/fetchers/automation/types";
import updateAutomation from "@/fetchers/automation/update-automation";
import { automationKeys } from "@/hooks/queries/automation/automation-query-keys";

// automation.changed stays in-process on the API, so the list is refreshed
// after each mutation instead of from a WebSocket message.
export function useSaveAutomation(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id?: string; data: SaveAutomationInput }) =>
      id ? updateAutomation(id, data) : createAutomation(projectId, data),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: automationKeys.list(projectId),
      }),
  });
}
