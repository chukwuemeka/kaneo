import type { SortColumnInput } from "@/fetchers/column/sort-column";

type ColumnSortOption = {
  labelKey: string;
  by: SortColumnInput["by"];
  direction: SortColumnInput["direction"];
};

// Priority ranks run low to high on the server, so "highest first" is desc.
export const COLUMN_SORT_OPTIONS: ColumnSortOption[] = [
  {
    labelKey: "tasks:kanban.sort.dueSoonest",
    by: "due_date",
    direction: "asc",
  },
  {
    labelKey: "tasks:kanban.sort.dueLatest",
    by: "due_date",
    direction: "desc",
  },
  {
    labelKey: "tasks:kanban.sort.priorityHighest",
    by: "priority",
    direction: "desc",
  },
  { labelKey: "tasks:kanban.sort.newest", by: "created_at", direction: "desc" },
  { labelKey: "tasks:kanban.sort.oldest", by: "created_at", direction: "asc" },
  { labelKey: "tasks:kanban.sort.nameAsc", by: "title", direction: "asc" },
];
