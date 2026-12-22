import { DndContext, TouchSensor, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext } from "@dnd-kit/sortable";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import type { CardField } from "@/components/custom-fields/card-fields";
import type Task from "@/types/task";
import TaskCard from "./task-card";

vi.mock("@tanstack/react-router", () => ({ useNavigate: () => vi.fn() }));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { resolvedLanguage: "en-US" },
  }),
  initReactI18next: { type: "3rdParty", init: vi.fn() },
}));
vi.mock("@/hooks/queries/task/use-cached-project", () => {
  const state = {
    project: {
      id: "project",
      slug: "PROJ",
      columns: [
        { id: "shared", slug: "shared", isFinal: true },
        { id: "shared", slug: "shared", isFinal: false },
      ],
    },
  };
  return {
    useCachedProject: (select?: (project: typeof state.project) => unknown) =>
      select ? select(state.project) : state.project,
  };
});
const defaultPrefs = {
  showLabels: true,
  showPriority: true,
  showDueDates: true,
  showTaskNumbers: true,
  showAssignees: true,
  showDescriptionIcon: true,
  showAttachmentIcon: true,
};
const prefs = vi.hoisted(() => ({ current: {} as Record<string, boolean> }));
vi.mock("@/store/user-preferences", () => ({
  useUserPreferencesStore: (
    select?: (state: typeof prefs.current) => unknown,
  ) => (select ? select(prefs.current) : prefs.current),
}));
vi.mock("@/hooks/mutations/task/use-delete-task", () => ({
  useDeleteTask: () => ({ mutateAsync: vi.fn() }),
}));
vi.mock("@/hooks/queries/workspace/use-active-workspace", () => ({
  default: () => ({}),
}));
vi.mock(
  "@/hooks/queries/workspace-users/use-get-active-workspace-users",
  () => ({ useGetActiveWorkspaceUsers: () => ({}) }),
);
vi.mock(
  "@/hooks/queries/custom-field/use-get-custom-field-values-by-project",
  () => ({ default: () => ({ data: [] }) }),
);
vi.mock("@/components/task/task-progress-badges", () => ({
  TaskProgressBadges: () => null,
}));
vi.mock("@/components/task/task-pull-requests", () => ({
  TaskPullRequests: () => null,
}));
const cardFields = vi.hoisted((): CardField[] => []);
vi.mock("@/components/custom-fields/use-task-card-fields", () => ({
  useTaskCardFields: () => cardFields,
}));
vi.mock("@/hooks/use-workspace-permission", () => ({
  // Only the priority picker is editable, so it's the one chip under test.
  useWorkspacePermission: () =>
    new Proxy({}, { get: (_, key) => () => key === "canUpdateTasks" }),
}));
vi.mock("@/hooks/mutations/task/use-update-task-status-priority", () => ({
  useUpdateTaskPriority: () => ({ mutateAsync: vi.fn() }),
}));
vi.mock("./task-card-context-menu/task-card-context-menu-content", () => ({
  default: () => null,
}));

beforeEach(() => {
  prefs.current = { ...defaultPrefs };
});

afterEach(() => {
  cleanup();
  onDragStart.mockClear();
  cardFields.length = 0;
});

const queryClient = new QueryClient();
const onDragStart = vi.fn();

function Board({ children }: { children: ReactNode }) {
  // Same activation constraint as the board.
  const sensors = useSensors(
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 10 },
    }),
  );
  return (
    <DndContext sensors={sensors} onDragStart={onDragStart}>
      <SortableContext items={["task"]}>{children}</SortableContext>
    </DndContext>
  );
}

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>
    <Board>{children}</Board>
  </QueryClientProvider>
);

const touchAt = { touches: [{ clientX: 0, clientY: 0 }] };
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const holdPastDelay = () => wait(300);

const task: Task = {
  id: "task",
  title: "Open work",
  status: "shared",
  projectId: "project",
  number: 1,
  description: null,
  priority: "high",
  startDate: null,
  dueDate: "2030-01-01T00:00:00Z",
  position: 1,
  createdAt: "2026-10-01T00:00:00Z",
  userId: null,
  assigneeId: null,
  assigneeName: null,
  labels: [{ id: "label", name: "Regression label", color: "red" }],
};

it("does not add a transform transition when sortable disables it", () => {
  const view = render(<TaskCard task={task} />, { wrapper });
  const card = view.container.querySelector<HTMLElement>("[data-task-id]");
  expect(card).not.toBeNull();
  expect(card?.style.transition).toBe("");
});

it("starts a drag when the card body is held", async () => {
  render(<TaskCard task={task} isFinalColumn={false} />, { wrapper });
  const title = screen.getByText("Open work");
  fireEvent.touchStart(title, touchAt);
  await holdPastDelay();
  fireEvent.touchEnd(title);
  expect(onDragStart).toHaveBeenCalledOnce();
  // dnd-kit swallows document clicks for 50ms after a drag ends.
  await wait(60);
});

it("opens a chip's picker on tap without starting a drag", async () => {
  render(<TaskCard task={task} isFinalColumn={false} />, { wrapper });
  const chip = screen.getByTitle(/^tasks:priority.label/);
  fireEvent.touchStart(chip, touchAt);
  fireEvent.touchEnd(chip);
  fireEvent.click(chip);
  expect(
    await screen.findByPlaceholderText("tasks:bulk.priorityPlaceholder"),
  ).toBeVisible();
  await holdPastDelay();
  expect(onDragStart).not.toHaveBeenCalled();
});

it("doesn't start a drag when a chip is held", async () => {
  render(<TaskCard task={task} isFinalColumn={false} />, { wrapper });
  const chip = screen.getByTitle(/^tasks:priority.label/);
  fireEvent.touchStart(chip, touchAt);
  await holdPastDelay();
  fireEvent.touchEnd(chip);
  expect(onDragStart).not.toHaveBeenCalled();
});

it("doesn't start a drag when the hidden custom fields button is held", async () => {
  cardFields.push(
    ...["One", "Two", "Three"].map((name) => ({
      fieldId: name,
      name,
      type: "text" as const,
      value: name,
    })),
  );
  render(<TaskCard task={task} isFinalColumn={false} />, { wrapper });
  const more = screen.getByText("+1");
  fireEvent.touchStart(more, touchAt);
  await holdPastDelay();
  fireEvent.touchEnd(more);
  expect(onDragStart).not.toHaveBeenCalled();
});

it("doesn't start a drag when the portaled picker is held", async () => {
  render(<TaskCard task={task} isFinalColumn={false} />, { wrapper });
  fireEvent.click(screen.getByTitle(/^tasks:priority.label/));
  const search = await screen.findByPlaceholderText(
    "tasks:bulk.priorityPlaceholder",
  );
  fireEvent.touchStart(search, touchAt);
  await holdPastDelay();
  fireEvent.touchEnd(search);
  expect(onDragStart).not.toHaveBeenCalled();
});

it("keeps details in the rendered open column despite a final column sharing its slug", () => {
  const view = render(<TaskCard task={task} isFinalColumn={false} />, {
    wrapper,
  });
  expect(screen.getByText("Regression label")).toBeVisible();
  view.rerender(<TaskCard task={task} isFinalColumn />);
  expect(screen.getByText("Open work")).toBeVisible();
});

const priorityTitle = /^tasks:priority.label/;
const dueTitle = "tasks:due.fullDate";

it("shows labels, priority and due date on a completed card", () => {
  render(<TaskCard task={task} isFinalColumn />, { wrapper });
  expect(screen.getByText("Regression label")).toBeVisible();
  expect(screen.getByTitle(priorityTitle)).toBeVisible();
  expect(screen.getByTitle(dueTitle)).toBeVisible();
});

it.each([
  ["an open", false],
  ["a completed", true],
])("orders labels, priority, due date on %s card", (_name, isFinalColumn) => {
  render(<TaskCard task={task} isFinalColumn={isFinalColumn} />, { wrapper });
  const label = screen.getByText("Regression label");
  const priority = screen.getByTitle(priorityTitle);
  const due = screen.getByTitle(dueTitle);
  const follows = Node.DOCUMENT_POSITION_FOLLOWING;
  expect(label.compareDocumentPosition(priority) & follows).toBeTruthy();
  expect(priority.compareDocumentPosition(due) & follows).toBeTruthy();
});

it.each([
  ["showLabels", () => screen.queryByText("Regression label")],
  ["showPriority", () => screen.queryByTitle(priorityTitle)],
  ["showDueDates", () => screen.queryByTitle(dueTitle)],
])("hides the chip on a completed card when %s is off", (pref, query) => {
  prefs.current = { ...defaultPrefs, [pref]: false };
  render(<TaskCard task={task} isFinalColumn />, { wrapper });
  expect(query()).not.toBeInTheDocument();
});

it("doesn't render other chips on a completed card", () => {
  cardFields.push({
    fieldId: "f",
    name: "Field",
    type: "text" as const,
    value: "Custom value",
  });
  const view = render(<TaskCard task={task} isFinalColumn={false} />, {
    wrapper,
  });
  expect(screen.getByText("Custom value")).toBeVisible();
  view.rerender(<TaskCard task={task} isFinalColumn />);
  expect(screen.queryByText("Custom value")).not.toBeInTheDocument();
});

it("renders no chip row on a completed card with nothing to show", () => {
  prefs.current = {
    ...defaultPrefs,
    showLabels: false,
    showPriority: false,
    showDueDates: false,
  };
  const { container } = render(<TaskCard task={task} isFinalColumn />, {
    wrapper,
  });
  expect(container.querySelector(".opacity-70:empty")).not.toBeNull();
});

it("places parent and subtask indicators together on the card", () => {
  render(
    <TaskCard
      task={{
        ...task,
        subtaskParents: [
          { id: "parent", title: "Parent", projectId: "project" },
        ],
        subtaskCounts: { completed: 0, total: 1 },
      }}
      isFinalColumn={false}
    />,
    { wrapper },
  );
  const parent = screen.getByRole("button", {
    name: "tasks:subtasks.parentIndicator",
  });
  const children = screen.getByRole("button", {
    name: "tasks:subtasks.progress",
  });
  expect(parent.nextElementSibling).toBe(children);
  expect(parent.parentElement).toHaveClass("flex", "flex-wrap");
});

const descriptionTitle = "tasks:hasDescription";
const attachmentTitle = "tasks:attachmentCount";
const detailedTask: Task = {
  ...task,
  description: "Some details",
  attachmentCount: 2,
};

it("shows description and attachment chips after the due date", () => {
  render(<TaskCard task={detailedTask} isFinalColumn={false} />, { wrapper });
  const due = screen.getByTitle(dueTitle);
  const description = screen.getByTitle(descriptionTitle);
  const attachment = screen.getByTitle(attachmentTitle);
  const follows = Node.DOCUMENT_POSITION_FOLLOWING;
  expect(due.compareDocumentPosition(description) & follows).toBeTruthy();
  expect(
    description.compareDocumentPosition(attachment) & follows,
  ).toBeTruthy();
  expect(attachment).toHaveTextContent("2");
});

it.each([
  ["showDescriptionIcon", descriptionTitle, attachmentTitle],
  ["showAttachmentIcon", attachmentTitle, descriptionTitle],
])("hides the chip when %s is off", (pref, hidden, shown) => {
  prefs.current = { ...defaultPrefs, [pref]: false };
  render(<TaskCard task={detailedTask} isFinalColumn={false} />, { wrapper });
  expect(screen.queryByTitle(hidden)).not.toBeInTheDocument();
  expect(screen.getByTitle(shown)).toBeVisible();
});

it("shows no description or attachment chip without either", () => {
  render(<TaskCard task={{ ...task, attachmentCount: 0 }} />, { wrapper });
  expect(screen.queryByTitle(descriptionTitle)).not.toBeInTheDocument();
  expect(screen.queryByTitle(attachmentTitle)).not.toBeInTheDocument();
});
