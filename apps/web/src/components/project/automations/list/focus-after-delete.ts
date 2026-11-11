type Identified = { id: string };

// Where focus goes once an automation is deleted: the next row in its tab,
// else the previous one, else the tab's create button.
export function focusTargetAfterDelete(
  deletedId: string,
  siblings: Identified[],
  root: ParentNode = document,
): HTMLElement | null {
  const index = siblings.findIndex((item) => item.id === deletedId);
  const neighbour = siblings[index + 1] ?? siblings[index - 1];
  const row = neighbour
    ? root.querySelector<HTMLElement>(
        `[data-automation-row="${CSS.escape(neighbour.id)}"] [data-row-main]`,
      )
    : null;
  return (
    row ??
    root.querySelector<HTMLElement>(
      '[role="tabpanel"]:not([hidden]) [data-automation-create]',
    )
  );
}
