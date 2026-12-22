import { VALID_PRIORITIES } from "../../task/validate-task-fields";

export type SortBy =
  | "due_date"
  | "priority"
  | "created_at"
  | "custom_field"
  | "title";
export type SortDirection = "asc" | "desc";

export type SortableTask = {
  id: string;
  title?: string;
  position: number | null;
  priority: string;
  dueDate: Date | null;
  createdAt: Date;
  // Raw custom field value; only numbers sort, anything else counts as empty.
  fieldValue?: string | null;
};

const titleCollator = new Intl.Collator("en", {
  numeric: true,
  sensitivity: "base",
});

function sortKey(task: SortableTask, by: SortBy): number | string | null {
  switch (by) {
    case "due_date":
      // Due dates are stored as the member's local midnight for that day, so
      // tasks set by the same member for the same day compare equal and keep
      // their current order. Members in other time zones store other instants.
      return task.dueDate ? task.dueDate.getTime() : null;
    case "priority": {
      const rank = VALID_PRIORITIES.indexOf(
        task.priority as (typeof VALID_PRIORITIES)[number],
      );
      // "no-priority" (rank 0) and unknown values behave like an empty value.
      return rank > 0 ? rank : null;
    }
    case "created_at":
      return task.createdAt.getTime();
    case "title": {
      const title = task.title?.trim();
      return title ? title : null;
    }
    case "custom_field": {
      if (task.fieldValue == null || task.fieldValue.trim() === "") return null;
      const value = Number(task.fieldValue);
      return Number.isFinite(value) ? value : null;
    }
  }
}

/**
 * Orders one column's tasks. Empty values go last in both directions, and
 * ties keep the current board order, so sorting twice changes nothing.
 */
export function sortTasks<T extends SortableTask>(
  tasks: readonly T[],
  by: SortBy,
  direction: SortDirection,
): T[] {
  const sign = direction === "desc" ? -1 : 1;
  const keyed = tasks.map((task) => ({ task, key: sortKey(task, by) }));
  keyed.sort((a, b) => {
    if (a.key !== b.key) {
      if (a.key === null) return 1;
      if (b.key === null) return -1;
      if (typeof a.key === "string" && typeof b.key === "string") {
        const byTitle = titleCollator.compare(a.key, b.key);
        // Titles equal ignoring case fall through to the shared tie-break.
        if (byTitle !== 0) return byTitle * sign;
      } else if (typeof a.key === "number" && typeof b.key === "number") {
        return (a.key - b.key) * sign;
      }
    }
    const byPosition = (a.task.position ?? 0) - (b.task.position ?? 0);
    return byPosition !== 0 ? byPosition : a.task.id.localeCompare(b.task.id);
  });
  return keyed.map(({ task }) => task);
}

/** New positions (0..n-1) for tasks whose position changes. */
export function changedPositions(
  ordered: readonly SortableTask[],
): { id: string; position: number }[] {
  return ordered.flatMap((task, position) =>
    task.position === position ? [] : [{ id: task.id, position }],
  );
}
