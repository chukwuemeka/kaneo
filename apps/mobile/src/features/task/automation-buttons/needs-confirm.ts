import type { AutomationButton, Column } from "@/lib/api/types";

const DESTRUCTIVE = new Set(["unassign", "remove_label", "clear_due_date"]);

/**
 * A card button asks first when a step can't be undone automatically:
 * unassigning, removing a label, clearing the due date, or moving the task
 * into a final column.
 */
export function needsConfirm(
  actions: AutomationButton["actions"],
  columns: readonly Pick<Column, "id" | "isFinal">[],
): boolean {
  return actions.some(
    (action) =>
      DESTRUCTIVE.has(action.type) ||
      (action.type === "move_to_column" &&
        columns.some((col) => col.id === action.columnId && col.isFinal)),
  );
}
