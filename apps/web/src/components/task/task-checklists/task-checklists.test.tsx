import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import TaskChecklists from "./index";

const mocks = vi.hoisted(() => ({
  canUpdateTasks: vi.fn(() => true),
  checklists: vi.fn(),
  isPending: vi.fn(() => false),
  mutate: new Map<string, ReturnType<typeof vi.fn>>(),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, values?: Record<string, unknown>) =>
      values ? `${key} ${JSON.stringify(values)}` : key,
  }),
}));
vi.mock("@/hooks/use-workspace-permission", () => ({
  useWorkspacePermission: () => ({ canUpdateTasks: mocks.canUpdateTasks }),
}));
vi.mock("@/hooks/queries/checklist/use-checklists", () => ({
  default: () => ({
    data: mocks.checklists(),
    isError: false,
    isPending: mocks.isPending(),
  }),
}));
vi.mock("@/hooks/mutations/checklist/use-checklist-mutation", () => ({
  default: (fn: { name: string }) => {
    if (!mocks.mutate.has(fn.name)) mocks.mutate.set(fn.name, vi.fn());
    return { mutate: mocks.mutate.get(fn.name) };
  },
}));

const item = (id: string, title: string, isCompleted = false) => ({
  id,
  checklistId: "c1",
  title,
  isCompleted,
  position: 0,
  completedAt: null,
  createdAt: "",
  updatedAt: "",
});

const checklist = {
  id: "c1",
  taskId: "t1",
  title: "Launch",
  position: 0,
  createdAt: "",
  updatedAt: "",
  items: [item("i1", "Tag", true), item("i2", "Notes")],
};

const mutation = (name: string) => mocks.mutate.get(name) ?? vi.fn();

beforeEach(() => {
  mocks.mutate.clear();
  mocks.canUpdateTasks.mockReturnValue(true);
  mocks.checklists.mockReturnValue([checklist]);
  mocks.isPending.mockReturnValue(false);
});
afterEach(cleanup);

describe("TaskChecklists", () => {
  it("shows progress and toggles an item", () => {
    render(<TaskChecklists taskId="t1" />);
    expect(
      screen.getByText('tasks:checklists.progress {"completed":1,"total":2}'),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByLabelText('tasks:checklists.completeItem {"title":"Notes"}'),
    );
    expect(mutation("updateChecklistItem")).toHaveBeenCalledWith({
      taskId: "t1",
      checklistId: "c1",
      itemId: "i2",
      isCompleted: true,
    });
  });

  it("adds an item with Enter and keeps the input open", () => {
    render(<TaskChecklists taskId="t1" />);
    fireEvent.click(screen.getByText("tasks:checklists.addItem"));
    const input = screen.getByLabelText("tasks:checklists.addItem");
    fireEvent.change(input, { target: { value: "  Ship  " } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(mutation("createChecklistItem")).toHaveBeenCalledWith({
      taskId: "t1",
      checklistId: "c1",
      title: "Ship",
    });
    expect(
      (screen.getByLabelText("tasks:checklists.addItem") as HTMLInputElement)
        .value,
    ).toBe("");
  });

  it("renames an item and cancels with Escape", () => {
    render(<TaskChecklists taskId="t1" />);
    fireEvent.click(screen.getByText("Notes"));
    const input = screen.getByLabelText("tasks:checklists.renameItem");
    fireEvent.change(input, { target: { value: "Release notes" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(mutation("updateChecklistItem")).toHaveBeenCalledWith({
      taskId: "t1",
      checklistId: "c1",
      itemId: "i2",
      title: "Release notes",
    });

    fireEvent.click(screen.getByText("Tag"));
    fireEvent.keyDown(screen.getByLabelText("tasks:checklists.renameItem"), {
      key: "Escape",
    });
    expect(screen.queryByLabelText("tasks:checklists.renameItem")).toBeNull();
  });

  it("reorders items with Alt+Arrow and the move buttons", () => {
    render(<TaskChecklists taskId="t1" />);
    fireEvent.keyDown(screen.getByText("Tag"), {
      key: "ArrowDown",
      altKey: true,
    });
    expect(mutation("reorderChecklistItems")).toHaveBeenLastCalledWith({
      taskId: "t1",
      checklistId: "c1",
      itemIds: ["i2", "i1"],
    });
    const [, secondUp] = screen.getAllByLabelText(
      "tasks:checklists.moveItemUp",
    );
    fireEvent.click(secondUp);
    expect(mutation("reorderChecklistItems")).toHaveBeenCalledTimes(2);
  });

  it("deletes an item", () => {
    render(<TaskChecklists taskId="t1" />);
    fireEvent.click(screen.getAllByLabelText("tasks:checklists.deleteItem")[0]);
    expect(mutation("deleteChecklistItem")).toHaveBeenCalledWith({
      taskId: "t1",
      checklistId: "c1",
      itemId: "i1",
    });
  });

  it("creates a checklist from the section button", () => {
    mocks.checklists.mockReturnValue([]);
    render(<TaskChecklists taskId="t1" />);
    fireEvent.click(
      screen.getByRole("button", { name: "tasks:checklists.add" }),
    );
    const input = screen.getByRole("textbox", { name: "tasks:checklists.add" });
    fireEvent.change(input, { target: { value: "QA" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(mutation("createChecklist")).toHaveBeenCalledWith({
      taskId: "t1",
      title: "QA",
    });
  });

  it("is read-only for viewers and hidden when empty", () => {
    mocks.canUpdateTasks.mockReturnValue(false);
    render(<TaskChecklists taskId="t1" />);
    expect(screen.queryByText("tasks:checklists.addItem")).toBeNull();
    expect(screen.queryByLabelText("tasks:checklists.deleteItem")).toBeNull();
    cleanup();
    mocks.checklists.mockReturnValue([]);
    const { container } = render(<TaskChecklists taskId="t1" />);
    expect(container.innerHTML).toBe("");
  });
  it("renders nothing while checklists load", () => {
    mocks.isPending.mockReturnValue(true);
    mocks.checklists.mockReturnValue(undefined);
    const { container } = render(<TaskChecklists taskId="t1" />);
    expect(container.innerHTML).toBe("");
  });
});
