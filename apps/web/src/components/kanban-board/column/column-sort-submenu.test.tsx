import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { ColumnSortSubmenu } from "./column-sort-submenu";

const mocks = vi.hoisted(() => ({
  mutateAsync: vi.fn(async () => ({ tasks: [] })),
  sort: { field: "position", direction: "asc" },
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/hooks/mutations/column/use-sort-column", () => ({
  useSortColumn: () => ({ mutateAsync: mocks.mutateAsync }),
}));
vi.mock("@/hooks/use-board-sort", () => ({
  useBoardSort: () => ({ sort: mocks.sort }),
}));
vi.mock("@/lib/toast", () => ({ toast: { error: vi.fn() } }));

afterEach(() => {
  cleanup();
  mocks.sort = { field: "position", direction: "asc" };
  mocks.mutateAsync.mockClear();
});

function open() {
  render(
    <ContextMenu>
      <ContextMenuTrigger>area</ContextMenuTrigger>
      <ContextMenuContent>
        <ColumnSortSubmenu projectId="p" columnId="c" />
      </ContextMenuContent>
    </ContextMenu>,
  );
  fireEvent.contextMenu(screen.getByText("area"));
  fireEvent.click(screen.getByText("tasks:kanban.sort.label"));
}

it("lists six sort options", async () => {
  open();
  expect(await screen.findAllByRole("menuitem")).toHaveLength(7); // + trigger
  expect(screen.queryByText("tasks:kanban.sort.viewSortNote")).toBeNull();
});

it("sorts the column with the chosen key and direction", async () => {
  open();
  fireEvent.click(await screen.findByText("tasks:kanban.sort.priorityHighest"));
  expect(mocks.mutateAsync).toHaveBeenCalledWith({
    projectId: "p",
    columnId: "c",
    by: "priority",
    direction: "desc",
  });
});

it("notes that an active view sort overrides the saved order", async () => {
  mocks.sort = { field: "title", direction: "asc" };
  open();
  expect(
    await screen.findByText("tasks:kanban.sort.viewSortNote"),
  ).toBeTruthy();
});
