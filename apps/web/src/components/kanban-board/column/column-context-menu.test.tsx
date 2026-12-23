import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import type { ProjectWithTasks } from "@/types/project";
import Column from "./index";

const mocks = vi.hoisted(() => ({
  canCreate: vi.fn(() => true),
  canUpdate: vi.fn(() => true),
  watch: vi.fn(),
}));
vi.mock("@/hooks/mutations/column/use-set-column-watch", () => ({
  useSetColumnWatch: () => ({ mutate: mocks.watch }),
}));

vi.mock("@dnd-kit/core", () => ({
  useDroppable: () => ({ setNodeRef: vi.fn(), isOver: false }),
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/hooks/use-workspace-permission", () => ({
  useWorkspacePermission: () => ({
    canCreateTasks: mocks.canCreate,
    canUpdateTasks: mocks.canUpdate,
  }),
}));
vi.mock("@/store/background", () => ({
  useBackgroundStore: () => ({ background: null }),
}));
vi.mock("@/components/shared/modals/create-task-modal", () => ({
  default: ({
    open,
    projectId,
    status,
    onClose,
  }: {
    open: boolean;
    projectId: string;
    status: string;
    onClose: () => void;
  }) =>
    open ? (
      <div role="dialog" aria-label={`${projectId}:${status}`}>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>
    ) : null,
}));
vi.mock("./column-sort-submenu", () => ({
  ColumnSortSubmenu: ({ columnId }: { columnId: string }) => (
    <div role="menuitem">sort:{columnId}</div>
  ),
}));
vi.mock("./column-header", () => ({
  ColumnHeader: ({ onCreateTask }: { onCreateTask: () => void }) => (
    <button type="button" onClick={onCreateTask}>
      Plus
    </button>
  ),
}));
vi.mock("./column-dropzone", () => ({
  default: () => (
    <ContextMenu>
      <ContextMenuTrigger>Task card</ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem>Task action</ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  ),
}));

const column = {
  id: "in-progress",
  columnId: "column-1",
  slug: "in-progress",
  name: "In progress",
  icon: null,
  isFinal: false,
  tasks: [],
} satisfies ProjectWithTasks["columns"][number];

beforeEach(() => {
  mocks.canCreate.mockReturnValue(true);
  mocks.canUpdate.mockReturnValue(true);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderColumn() {
  render(
    <Column
      projectId="project-1"
      workspaceId="workspace-1"
      column={column}
      archiveTasks={[]}
      activeTaskId={null}
    />,
  );
}

describe("column context menu", () => {
  it("opens the create dialog for the clicked column and preserves the plus button", async () => {
    renderColumn();
    fireEvent.contextMenu(screen.getByRole("region", { name: "In progress" }));
    fireEvent.click(
      await screen.findByRole("menuitem", { name: "tasks:kanban.addTask" }),
    );
    expect(
      await screen.findByRole("dialog", { name: "project-1:in-progress" }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(screen.getByRole("button", { name: "Plus" }));
    expect(
      screen.getByRole("dialog", { name: "project-1:in-progress" }),
    ).toBeVisible();
  });

  it("keeps the task context menu when right-clicking a task", async () => {
    renderColumn();
    fireEvent.contextMenu(screen.getByText("Task card"));
    expect(
      await screen.findByRole("menuitem", { name: "Task action" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("menuitem", { name: "tasks:kanban.addTask" }),
    ).not.toBeInTheDocument();
  });

  it("does not offer task creation without permission", () => {
    mocks.canCreate.mockReturnValue(false);
    renderColumn();
    fireEvent.contextMenu(screen.getByRole("region", { name: "In progress" }));
    expect(
      screen.queryByRole("menuitem", { name: "tasks:kanban.addTask" }),
    ).not.toBeInTheDocument();
  });
  it("offers sorting for the clicked column only with update permission", async () => {
    renderColumn();
    fireEvent.contextMenu(screen.getByRole("region", { name: "In progress" }));
    expect(await screen.findByText("sort:column-1")).toBeVisible();
    cleanup();
    mocks.canUpdate.mockReturnValue(false);
    renderColumn();
    fireEvent.contextMenu(screen.getByRole("region", { name: "In progress" }));
    await screen.findByRole("menuitem", { name: "tasks:kanban.addTask" });
    expect(screen.queryByText("sort:column-1")).not.toBeInTheDocument();
  });
  it("offers no sort submenu for a column without a columnId", async () => {
    render(
      <Column
        projectId="project-1"
        workspaceId="workspace-1"
        column={{ ...column, columnId: undefined }}
        archiveTasks={[]}
        activeTaskId={null}
      />,
    );
    fireEvent.contextMenu(screen.getByRole("region", { name: "In progress" }));
    await screen.findByRole("menuitem", { name: "tasks:kanban.addTask" });
    expect(screen.queryByText(/^sort:/)).not.toBeInTheDocument();
  });

  it("offers watch to a viewer without update permission and toggles it", async () => {
    mocks.canCreate.mockReturnValue(false);
    mocks.canUpdate.mockReturnValue(false);
    renderColumn();
    fireEvent.contextMenu(screen.getByRole("region", { name: "In progress" }));
    fireEvent.click(
      await screen.findByRole("menuitem", { name: "tasks:kanban.watch.start" }),
    );
    expect(mocks.watch).toHaveBeenCalledWith({
      projectId: "project-1",
      columnId: "column-1",
      watching: true,
    });
  });

  it("offers to stop watching a watched list", async () => {
    render(
      <Column
        projectId="project-1"
        workspaceId="workspace-1"
        column={{ ...column, watching: true }}
        archiveTasks={[]}
        activeTaskId={null}
      />,
    );
    fireEvent.contextMenu(screen.getByRole("region", { name: "In progress" }));
    fireEvent.click(
      await screen.findByRole("menuitem", { name: "tasks:kanban.watch.stop" }),
    );
    expect(mocks.watch).toHaveBeenCalledWith({
      projectId: "project-1",
      columnId: "column-1",
      watching: false,
    });
  });

  it("hides watch without a columnId", async () => {
    render(
      <Column
        projectId="project-1"
        workspaceId="workspace-1"
        column={{ ...column, columnId: undefined }}
        archiveTasks={[]}
        activeTaskId={null}
      />,
    );
    fireEvent.contextMenu(screen.getByRole("region", { name: "In progress" }));
    await screen.findByRole("menuitem", { name: "tasks:kanban.addTask" });
    expect(
      screen.queryByRole("menuitem", { name: "tasks:kanban.watch.start" }),
    ).not.toBeInTheDocument();
  });
});
