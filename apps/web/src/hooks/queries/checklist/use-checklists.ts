import { useQuery } from "@tanstack/react-query";
import getChecklists from "@/fetchers/checklist/get-checklists";

export const checklistsQueryKey = (taskId: string) => ["checklists", taskId];

export default function useChecklists(taskId: string) {
  return useQuery({
    queryKey: checklistsQueryKey(taskId),
    queryFn: () => getChecklists(taskId),
    enabled: !!taskId,
  });
}
