import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import type Task from "@/types/task";
import { CopyToProjectDialog } from "./copy-to-project-dialog";

const mutate = vi.fn();
const useGetColumns = vi.fn();

vi.mock("@/hooks/mutations/task/use-duplicate-task", () => ({
  useDuplicateTask: () => ({ mutate, isPending: false }),
}));
vi.mock("@/hooks/queries/project/use-get-projects", () => ({
  default: () => ({
    data: [
      { id: "p1", name: "Alpha" },
      { id: "p2", name: "Beta" },
    ],
  }),
}));
vi.mock("@/hooks/queries/column/use-get-columns", () => ({
  useGetColumns: (projectId: string) => useGetColumns(projectId),
}));
vi.mock("@/components/ui/dialog", () => ({
  Dialog: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  DialogPopup: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  DialogHeader: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  DialogTitle: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  DialogDescription: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  DialogPanel: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  DialogFooter: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  DialogClose: ({ children }: { children: React.ReactNode }) => (
    <button type="button">{children}</button>
  ),
}));
vi.mock("./copy-target-select", () => ({
  CopyTargetSelect: ({
    label,
    value,
    items,
    onValueChange,
  }: {
    label: string;
    value: string;
    items: { value: string; label: string }[];
    onValueChange: (value: string) => void;
  }) => (
    <select
      aria-label={label}
      value={value}
      onChange={(event) => onValueChange(event.target.value)}
    >
      {items.map((item) => (
        <option key={item.value} value={item.value}>
          {item.label}
        </option>
      ))}
    </select>
  ),
}));

const task = { id: "t1", projectId: "p1", title: "Task" } as Task;

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it("lists projects, loads columns for the chosen one and sends the ids", () => {
  useGetColumns.mockImplementation((projectId: string) => ({
    data:
      projectId === "p2"
        ? [
            { id: "b1", name: "Backlog" },
            { id: "b2", name: "Doing" },
          ]
        : [{ id: "a1", name: "Todo" }],
  }));
  render(
    <CopyToProjectDialog task={task} workspaceId="w1" onClose={vi.fn()} />,
  );

  expect(screen.getByRole("option", { name: "Alpha" })).toBeInTheDocument();
  expect(screen.getByRole("option", { name: "Beta" })).toBeInTheDocument();
  expect(useGetColumns).toHaveBeenLastCalledWith("p1");

  fireEvent.change(screen.getByLabelText("tasks:copyToProject.project"), {
    target: { value: "p2" },
  });
  expect(useGetColumns).toHaveBeenLastCalledWith("p2");
  expect(screen.getByLabelText("tasks:copyToProject.column")).toHaveValue("b1");

  fireEvent.change(screen.getByLabelText("tasks:copyToProject.column"), {
    target: { value: "b2" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "tasks:copyToProject.confirm" }),
  );

  expect(mutate).toHaveBeenCalledWith(
    {
      taskId: "t1",
      destinationProjectId: "p2",
      destinationColumnId: "b2",
      workspaceId: "w1",
    },
    expect.any(Object),
  );
});
