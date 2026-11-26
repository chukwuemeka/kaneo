import { useMemo } from "react";
import type {
  ReferenceKind,
  ReferenceLookup,
} from "../model/describe-automation";
import { useReferenceChannels } from "./use-reference-channels";
import { useReferenceColumns } from "./use-reference-columns";
import { useReferenceFields } from "./use-reference-fields";
import { useReferenceLabels } from "./use-reference-labels";
import { useReferenceMembers } from "./use-reference-members";
import { useReferenceProjects } from "./use-reference-projects";

const LOADING = "…";

// Names ids for the given kinds only; the other lists are never fetched.
// TanStack Query shares each list between every row and picker using it.
// `targetProjectId` is the project a move action targets, for "targetColumn".
export function useReferenceLookup(
  kinds: ReadonlySet<ReferenceKind>,
  targetProjectId?: string,
) {
  const columns = useReferenceColumns(kinds.has("column"));
  const targetColumns = useReferenceColumns(
    kinds.has("targetColumn"),
    targetProjectId ?? "",
  );
  const projects = useReferenceProjects(kinds.has("project"));
  const labels = useReferenceLabels(kinds.has("label"));
  const members = useReferenceMembers(kinds.has("member"));
  const fields = useReferenceFields(kinds.has("field"));
  const channels = useReferenceChannels(kinds.has("channel"));

  return useMemo<ReferenceLookup>(() => {
    const lists = {
      column: { loading: columns.isLoading, items: columns.items },
      label: { loading: labels.isLoading, items: labels.all },
      member: {
        loading: members.isLoading,
        items: members.items.map((item) => ({
          id: item.id,
          name: item.name || item.email || "",
        })),
      },
      field: { loading: fields.isLoading, items: fields.items },
      channel: { loading: channels.isLoading, items: channels.items },
      project: { loading: projects.isLoading, items: projects.items },
      targetColumn: {
        loading: targetColumns.isLoading,
        items: targetColumns.items,
      },
    };
    const names = Object.fromEntries(
      Object.entries(lists).map(([kind, list]) => [
        kind,
        new Map(list.items.map((item) => [item.id, item.name])),
      ]),
    ) as Record<ReferenceKind, Map<string, string>>;
    return (kind, id) =>
      names[kind].get(id) ?? (lists[kind].loading ? LOADING : undefined);
  }, [columns, labels, members, fields, channels, projects, targetColumns]);
}
