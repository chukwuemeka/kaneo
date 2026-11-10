import type { Checklist, ChecklistItem } from "@/types/checklist";

// Pure cache patches applied optimistically before the server answers.

function byIds<T extends { id: string }>(rows: T[], ids: string[]) {
  const order = new Map(ids.map((id, index) => [id, index]));
  return [...rows].sort(
    (a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0),
  );
}

function mapChecklist(
  lists: Checklist[],
  checklistId: string,
  update: (checklist: Checklist) => Checklist,
) {
  return lists.map((list) => (list.id === checklistId ? update(list) : list));
}

export const renameChecklistPatch = (
  lists: Checklist[],
  { checklistId, title }: { checklistId: string; title: string },
) => mapChecklist(lists, checklistId, (list) => ({ ...list, title }));

export const deleteChecklistPatch = (
  lists: Checklist[],
  { checklistId }: { checklistId: string },
) => lists.filter((list) => list.id !== checklistId);

export const reorderChecklistsPatch = (
  lists: Checklist[],
  { checklistIds }: { checklistIds: string[] },
) => byIds(lists, checklistIds);

export const updateItemPatch = (
  lists: Checklist[],
  {
    checklistId,
    itemId,
    title,
    isCompleted,
  }: {
    checklistId: string;
    itemId: string;
    title?: string;
    isCompleted?: boolean;
  },
) =>
  mapChecklist(lists, checklistId, (list) => ({
    ...list,
    items: list.items.map((item): ChecklistItem =>
      item.id === itemId
        ? {
            ...item,
            ...(title !== undefined ? { title } : {}),
            ...(isCompleted !== undefined ? { isCompleted } : {}),
          }
        : item,
    ),
  }));

export const deleteItemPatch = (
  lists: Checklist[],
  { checklistId, itemId }: { checklistId: string; itemId: string },
) =>
  mapChecklist(lists, checklistId, (list) => ({
    ...list,
    items: list.items.filter((item) => item.id !== itemId),
  }));

export const reorderItemsPatch = (
  lists: Checklist[],
  { checklistId, itemIds }: { checklistId: string; itemIds: string[] },
) =>
  mapChecklist(lists, checklistId, (list) => ({
    ...list,
    items: byIds(list.items, itemIds),
  }));
