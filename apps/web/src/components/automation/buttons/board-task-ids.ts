type Board =
  | {
      columns: readonly { tasks: readonly { id: string }[] }[];
    }
  | null
  | undefined;

/** The tasks the board currently shows, which a board button runs on. */
export function boardTaskIds(board: Board): string[] {
  return (
    board?.columns.flatMap((column) => column.tasks.map((t) => t.id)) ?? []
  );
}
