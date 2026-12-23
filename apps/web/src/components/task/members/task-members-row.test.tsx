import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import type Task from "@/types/task";
import { TaskMembersRow } from "./task-members-row";

const add = vi.fn(async () => undefined);
const remove = vi.fn(async () => undefined);
let canUpdate = true;

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: { name?: string }) =>
      options?.name ? `${key}:${options.name}` : key,
  }),
}));
vi.mock("@/components/providers/auth-provider/hooks/use-auth", () => ({
  default: () => ({ user: { id: "me" } }),
}));
vi.mock("@/hooks/use-workspace-permission", () => ({
  useWorkspacePermission: () => ({ canUpdateTasks: () => canUpdate }),
}));
vi.mock("@/hooks/mutations/task/use-add-task-member", () => ({
  useAddTaskMember: () => ({ mutateAsync: add }),
}));
vi.mock("@/hooks/mutations/task/use-remove-task-member", () => ({
  useRemoveTaskMember: () => ({ mutateAsync: remove }),
}));
vi.mock("@/hooks/queries/workspace-users/use-get-project-members", () => ({
  default: () => ({
    data: [
      { id: "me", name: "Me", email: null, image: null },
      { id: "ada", name: "Ada", email: null, image: null },
      { id: "bob", name: "Bob", email: null, image: null },
    ],
  }),
}));
vi.mock("@/components/ui/popover", () => ({
  Popover: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  PopoverTrigger: ({ children }: { children: React.ReactNode }) => (
    <span>{children}</span>
  ),
  PopoverContent: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));
vi.mock("@/components/common/option-menu/option-menu", () => ({
  OptionMenu: ({
    options,
    onSelect,
  }: {
    options: { value: string; label: string }[];
    onSelect: (value: string) => void;
  }) => (
    <ul>
      {options.map((option) => (
        <li key={option.value}>
          <button type="button" onClick={() => onSelect(option.value)}>
            pick {option.label}
          </button>
        </li>
      ))}
    </ul>
  ),
}));

function task(memberIds: string[]) {
  return {
    id: "t1",
    projectId: "p1",
    members: memberIds.map((id) => ({
      id,
      name: id === "me" ? "Me" : "Ada",
      image: null,
    })),
  } as unknown as Task;
}

beforeEach(() => {
  canUpdate = true;
  vi.clearAllMocks();
});
afterEach(cleanup);

it("joins when the current user is not a member", () => {
  render(<TaskMembersRow task={task(["ada"])} workspaceId="w1" />);
  fireEvent.click(screen.getByText("tasks:members.join"));
  expect(add).toHaveBeenCalledWith({ taskId: "t1", userId: "me" });
});

it("leaves when the current user is a member", () => {
  render(<TaskMembersRow task={task(["me"])} workspaceId="w1" />);
  fireEvent.click(screen.getByText("tasks:members.leave"));
  expect(remove).toHaveBeenCalledWith({ taskId: "t1", userId: "me" });
});

it("offers only people who are not members yet, and adds the pick", () => {
  render(<TaskMembersRow task={task(["ada"])} workspaceId="w1" />);
  expect(screen.queryByText("pick Ada")).toBeNull();
  fireEvent.click(screen.getByText("pick Bob"));
  expect(add).toHaveBeenCalledWith({ taskId: "t1", userId: "bob" });
});

it("removes a member by clicking their avatar", () => {
  render(<TaskMembersRow task={task(["ada"])} workspaceId="w1" />);
  fireEvent.click(screen.getByTitle("Ada"));
  expect(remove).toHaveBeenCalledWith({ taskId: "t1", userId: "ada" });
});

it("is read-only without task:update", () => {
  canUpdate = false;
  render(<TaskMembersRow task={task(["ada"])} workspaceId="w1" />);
  expect(screen.getByTitle("Ada").tagName).toBe("SPAN");
  expect(screen.queryByText("tasks:members.join")).toBeNull();
  expect(screen.queryByLabelText("tasks:members.add")).toBeNull();
});
