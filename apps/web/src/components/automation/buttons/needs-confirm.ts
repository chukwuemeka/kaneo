import type { AutomationAction } from "@/fetchers/automation/types";

const DESTRUCTIVE = new Set(["unassign", "remove_label", "clear_due_date"]);

/**
 * Whether a button's steps can't be undone automatically: unassigning,
 * removing a label, clearing the due date, or moving into a final column.
 * Board buttons also confirm whenever they touch more than one task.
 */
export function hasDestructiveStep(
  actions: readonly AutomationAction[],
  columns: readonly { id: string; isFinal?: boolean | null }[],
): boolean {
  return actions.some(
    (action) =>
      DESTRUCTIVE.has(action.type) ||
      (action.type === "move_to_column" &&
        "columnId" in action &&
        columns.some((col) => col.id === action.columnId && col.isFinal)),
  );
}
